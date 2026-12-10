// The in-process change bus and the owner streams it feeds (TS-23). After a mutation commits, its changes are
// published to every open stream of the account. A stream hands them out in `seq` order, and reads the change
// log itself whenever what it was handed doesn't continue its cursor:
// - on connect, to replay everything after the client's cursor (`Last-Event-ID`);
// - after a gap, as when two commits publish out of order;
// - after falling behind: a client that stops reading never holds more than `bufferLimit` changes in memory.
// Once the replay on connect is done, the stream sends `live` with its `seq`, once: a client that started from its
// own copy of the collection knows from then on that it is current (TON-288).
// So delivery is correct even when a publish is lost, which is what lets a second instance swap the bus for
// Postgres LISTEN/NOTIFY later. A cursor the log no longer reaches, or one it never had, ends with `reset`.
// A stream also ends once the session that opened it is signed out, revoked or expired: while streams are open,
// the hub checks their sessions every 30 s. An email change, a recovery and an account's deletion end the account's
// other sessions' streams at once instead (TS-73, TS-74). A signed-in viewer's watch of a share ends the same way;
// a guest's has no session, and lasts as long as its connection (DRIFT-006).

import type { SSEPayload } from "elysia";

import { activeSessionIds, headSeq, readChanges, type Database } from "@tonaris/db";
import type { Change, StreamLive, StreamReset } from "@tonaris/domain";

import type { LogError } from "../observability";
import type { StreamSource } from "../sse";

export type ChangeEvent = SSEPayload<Change, "change"> & { id: string; data: Change };
export type ResetEvent = SSEPayload<StreamReset, "reset"> & { data: StreamReset };
export type LiveEvent = SSEPayload<StreamLive, "live"> & { data: StreamLive };
export type SyncEvent = ChangeEvent | ResetEvent | LiveEvent;

/** Where streams read what they weren't handed: the change log (packages/db). */
export type ChangeLog = {
  read(accountId: string, after: number, limit: number): Promise<Change[]>;
  head(accountId: string): Promise<number>;
};

/** The change log in the database. */
function databaseLog(db: Database): ChangeLog {
  return {
    read: (accountId, after, limit) => readChanges(db, accountId, after, limit),
    head: (accountId) => headSeq(db, accountId),
  };
}

/** Which of the streams' sessions are still live (packages/db). */
export type SessionCheck = { active(ids: readonly string[]): Promise<Set<string>> };

/** The sessions in the database. */
function databaseSessions(db: Database): SessionCheck {
  return { active: (ids) => activeSessionIds(db, ids) };
}

export type SyncHubOptions = {
  log: ChangeLog;
  /** Checks streams' sessions; without it, a stream lasts as long as its connection. */
  sessions?: SessionCheck;
  /** How often open streams' sessions are checked (TS-23). */
  sessionCheckMs?: number;
  /** Gets a failed session check; the streams stay open until the next one. */
  logError?: LogError;
  /** Changes read from the log at a time. */
  pageSize?: number;
  /** Changes a stream holds for a slow client before it drops them and reads the log instead. */
  bufferLimit?: number;
};

type StreamSettings = Required<Pick<SyncHubOptions, "log" | "pageSize" | "bufferLimit">>;

/** Who opened a watch, when signed in: it ends with their session, as their own streams do (TS-23). */
export type Watcher = {
  accountId: string;
  sessionId: string;
  /** Ends the watch's stream. */
  end(): void;
};

/** A watch on an account's writes: its listener, and its signed-in watcher, if it has one. */
type Watch = { listener: () => void; by: Watcher | undefined };

type Result = IteratorResult<SyncEvent, undefined>;
const done: Result = { done: true, value: undefined };

const changeEvent = (change: Change): ChangeEvent => ({
  id: String(change.seq),
  event: "change",
  data: change,
});

/** One owner stream: a pull source for `eventStream`. */
class Subscription implements StreamSource<SyncEvent> {
  /** The last `seq` handed to the stream. */
  #cursor: number;
  /** Published changes that continue the cursor, in order. */
  #buffer: Change[] = [];
  /** Whether the buffer may be missing changes, so the log must be read once it is drained. */
  #stale = true;
  #reading = false;
  /** Whether something was published during a read, which the read may not have seen. */
  #publishedDuringRead = false;
  #ended = false;
  /** Whether the stream has said it is live: once, when the replay from the log is done (TON-288). */
  #live = false;
  #wake: (() => void) | undefined;

  constructor(
    readonly accountId: string,
    /** The session that opened the stream, which it ends with. */
    readonly sessionId: string,
    cursor: number,
    private readonly options: StreamSettings,
    private readonly onEnd: () => void,
  ) {
    this.#cursor = cursor;
  }

  /** Takes published changes, if they continue what the stream has; otherwise marks it stale. */
  offer(changes: readonly Change[]): void {
    if (this.#ended) return;
    if (this.#reading) this.#publishedDuringRead = true;
    else if (!this.#stale) {
      for (const change of changes) {
        const last = this.#buffer.at(-1)?.seq ?? this.#cursor;
        if (change.seq <= last) continue;
        if (change.seq !== last + 1 || this.#buffer.length >= this.options.bufferLimit) {
          this.#buffer = [];
          this.#stale = true;
          break;
        }
        this.#buffer.push(change);
      }
    }
    this.#wake?.();
  }

  async next(): Promise<Result> {
    for (;;) {
      if (this.#ended) return done;
      const change = this.#buffer.shift();
      if (change) {
        this.#cursor = change.seq;
        return { done: false, value: changeEvent(change) };
      }
      if (this.#stale) {
        // oxlint-disable-next-line no-await-in-loop
        const reset = await this.#readLog();
        if (reset) {
          this.end();
          return { done: false, value: { event: "reset", data: reset } };
        }
        continue;
      }
      if (!this.#live) {
        this.#live = true;
        return { done: false, value: { event: "live", data: { seq: this.#cursor } } };
      }
      // oxlint-disable-next-line no-await-in-loop
      await new Promise<void>((resolve) => {
        this.#wake = resolve;
      });
      this.#wake = undefined;
    }
  }

  /** Refills the buffer from the log; a reset if the log can't continue the cursor. */
  async #readLog(): Promise<StreamReset | undefined> {
    this.#reading = true;
    this.#publishedDuringRead = false;
    try {
      // The head first: every change up to it is committed, so the read below sees all of them.
      const head = await this.options.log.head(this.accountId);
      if (this.#cursor > head) return { reason: "cursor_unknown" };
      const changes = await this.options.log.read(
        this.accountId,
        this.#cursor,
        this.options.pageSize,
      );
      const first = changes[0]?.seq;
      if (this.#cursor < head && first !== this.#cursor + 1) return { reason: "cursor_expired" };
      this.#buffer = changes;
      this.#stale = this.#publishedDuringRead || changes.length === this.options.pageSize;
      return undefined;
    } finally {
      this.#reading = false;
    }
  }

  end(): void {
    if (this.#ended) return;
    this.#ended = true;
    this.#buffer = [];
    this.#wake?.();
    this.onEnd();
  }
}

export type SyncHub = ReturnType<typeof createSyncHub>;

/** A hub on the database's change log and sessions. Close it on shutdown. */
export function databaseHub(
  db: Database,
  options: Omit<SyncHubOptions, "log" | "sessions"> = {},
): SyncHub {
  return createSyncHub({ log: databaseLog(db), sessions: databaseSessions(db), ...options });
}

export function createSyncHub(options: SyncHubOptions) {
  const {
    sessions,
    sessionCheckMs = 30_000,
    logError = (error, context) => console.error(`${context} failed`, error),
    ...rest
  } = options;
  const settings: StreamSettings = { pageSize: 500, bufferLimit: 1_000, ...rest };
  const streams = new Map<string, Set<Subscription>>();
  /** Who watches an account's writes without streaming its changes: guests and viewers of its shares (TS-23). */
  const watchers = new Map<string, Set<Watch>>();
  const notify = (accountId: string) => {
    for (const { listener } of watchers.get(accountId) ?? []) listener();
  };
  const shutdown = new AbortController();
  let checks: ReturnType<typeof setInterval> | undefined;

  /** Every open stream that ends with a session: the account's own streams, and signed-in viewers' watches. */
  const sessionStreams = (): {
    accountId: string;
    sessionId: string;
    end(): void;
  }[] => [
    ...[...streams.values()].flatMap((subscriptions) => Array.from(subscriptions)),
    ...[...watchers.values()].flatMap((watches) =>
      Array.from(watches).flatMap(({ by }) => (by ? [by] : [])),
    ),
  ];
  const endWhere = (ends: (stream: { accountId: string; sessionId: string }) => boolean) => {
    for (const stream of sessionStreams().filter(ends)) stream.end();
  };
  let signedInWatches = 0;

  /** Ends the streams whose sessions are no longer live. */
  async function checkSessions(): Promise<void> {
    const ids = [...new Set(sessionStreams().map(({ sessionId }) => sessionId))];
    if (!sessions || ids.length === 0) return;
    let active: Set<string>;
    try {
      active = await sessions.active(ids);
    } catch (error) {
      logError(error, "Checking stream sessions");
      return;
    }
    endWhere(({ sessionId }) => !active.has(sessionId));
  }

  /** Checks sessions only while streams, or signed-in watches, are open. */
  function scheduleChecks(): void {
    const any = streams.size > 0 || signedInWatches > 0;
    if (sessions && any && !checks) {
      checks = setInterval(() => void checkSessions(), sessionCheckMs);
    } else if (!any && checks) {
      clearInterval(checks);
      checks = undefined;
    }
  }

  return {
    /** Hands committed changes to the account's open streams (TS-20 step 6). */
    publish(accountId: string, changes: readonly Change[]): void {
      if (changes.length === 0) return;
      for (const stream of streams.get(accountId) ?? []) stream.offer(changes);
      notify(accountId);
    },

    /** Tells the account's watchers it wrote something the change log doesn't carry, such as sharing (TON-70). */
    notify,

    /**
     * Calls `listener` after each of the account's writes; answers how to stop. A watch `by` someone signed in ends
     * with their session, as their own streams do: at the next check, or at once with `endSessionsOf`. A guest's
     * has no session: it must say so (DRIFT-102), so a signed-in watch can't leave its session out by mistake.
     */
    watch(accountId: string, listener: () => void, who: Watcher | "guest"): () => void {
      const by = who === "guest" ? undefined : who;
      const watch: Watch = { listener, by };
      const account = watchers.get(accountId) ?? new Set();
      watchers.set(accountId, account.add(watch));
      if (by) signedInWatches += 1;
      scheduleChecks();
      let stopped = false;
      return () => {
        if (stopped) return;
        stopped = true;
        account.delete(watch);
        if (account.size === 0) watchers.delete(accountId);
        if (by) signedInWatches -= 1;
        scheduleChecks();
      };
    },

    /**
     * A stream of the account's changes after `cursor`, opened by `sessionId`. It leaves the hub when it ends, and
     * ends once that session is no longer live.
     */
    subscribe(accountId: string, cursor: number, sessionId: string): StreamSource<SyncEvent> {
      const subscription: Subscription = new Subscription(
        accountId,
        sessionId,
        cursor,
        settings,
        () => {
          const account = streams.get(accountId);
          account?.delete(subscription);
          if (account?.size === 0) streams.delete(accountId);
          scheduleChecks();
        },
      );
      const account = streams.get(accountId) ?? new Set();
      streams.set(accountId, account.add(subscription));
      scheduleChecks();
      return subscription;
    },

    /**
     * Ends the account's streams at once, but those `keepSessionId` opened: after a change that ended the account's
     * other sessions and can't wait for the next check, such as an email change, a recovery or a deletion.
     */
    endSessionsOf(accountId: string, keepSessionId?: string): void {
      endWhere(
        (stream) =>
          stream.accountId === accountId &&
          (keepSessionId === undefined || stream.sessionId !== keepSessionId),
      );
    },

    /** Aborts on `close()`: every stream ends, so a graceful stop can complete (TS-23). */
    signal: shutdown.signal,

    close(): void {
      shutdown.abort();
      clearInterval(checks);
      checks = undefined;
    },

    /** Open streams, for tests and diagnostics. */
    get size(): number {
      let size = 0;
      for (const open of streams.values()) size += open.size;
      return size;
    },
  };
}
