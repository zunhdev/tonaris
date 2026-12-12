// One signed-in client's sync: the engine on the stream, the outbox for writes, the save states, and the
// collections: the collection's content with the albums' links, the custom fields and their values, and the person's
// view choices, defaults and manual order. The web app makes one per tab, for the signed-in account (src/features/sync). With tabs, the
// account's tabs share one stream, and the outbox and the review queue are kept in the browser, so a reload loses
// nothing: the next tab adopts what a gone tab left unsent (TS-22, TS-23). The client also tells changes saved
// elsewhere from this tab's own, for the views to highlight (DS-82).

import { createAlbumCollection } from "./albums";
import { createCaptures, type Captures } from "./captures";
import { createChangesElsewhere } from "./elsewhere";
import { createSyncEngine, type Fetch, type SyncEngine, type SyncEngineOptions } from "./engine";
import { createFieldValueCollection } from "./field-values";
import { createFieldCollection } from "./fields";
import { createImports } from "./imports";
import { createLinkCollection } from "./links";
import { createContainerCollection, createMembershipCollection } from "./lists";
import { createOutbox, outboxClock } from "./outbox";
import { memoryPersistence, type SyncPersistence } from "./persistence";
import { createArrange, createPositionCollection } from "./positions";
import { createReferenceCollection } from "./references";
import { createSaveStates } from "./save-states";
import { entrySender } from "./transport";
import { createTrash, createTrashUnitCollection } from "./trash";
import { createDefaultsCollection, createViewCollection } from "./views";
import { createWriter } from "./writer";

export type SyncClientOptions = SyncEngineOptions & {
  /** How long a mutation request may take before it counts as unanswered. */
  requestTimeoutMs?: number;
  /** How long a capture's request may take, waiting on metadata sources, before it counts as unanswered. */
  captureTimeoutMs?: number;
  /** How long a write may take to reach the stream before it shows as unconfirmed (TS-24). */
  confirmWithinMs?: number;
  /** Where unsent writes and conflicts are kept; in memory by default, so a reload loses them. */
  persistence?: SyncPersistence;
  /** How often the leading tab looks for gone tabs' unsent writes. */
  adoptEveryMs?: number;
  /**
   * The engine to hold content from, instead of the account's own stream: a share's, for a share the person edits
   * (TS-24, TON-191).
   */
  engine?: SyncEngine;
  /**
   * The person's own records, kept as they are: their view choices, defaults, manual order, Trash and Shared with me.
   * A share's client shows the share's content in the person's own presentation (FR-07.17).
   */
  personal?: PersonalRecords;
};

/** The person's own records a share's client keeps from their own (TON-191). */
export type PersonalRecords = {
  views: ReturnType<typeof createViewCollection>;
  defaults: ReturnType<typeof createDefaultsCollection>;
  positions: ReturnType<typeof createPositionCollection>;
  trashUnits: ReturnType<typeof createTrashUnitCollection>;
  references: ReturnType<typeof createReferenceCollection>;
  arrange: ReturnType<typeof createArrange>;
};

export type SyncClient = ReturnType<typeof createSyncClient>;

export function createSyncClient({
  persistence = memoryPersistence(),
  adoptEveryMs = 10_000,
  engine: given,
  personal,
  ...options
}: SyncClientOptions) {
  const engine = given ?? createSyncEngine(options);
  const states = createSaveStates({ persistence });
  let writer: ReturnType<typeof createWriter> | undefined;
  // One clock for both lanes, so a capture made in the same millisecond as the list it goes into waits for it
  // (TON-299).
  const clock = outboxClock();
  const outbox = createOutbox({
    clock,
    send: entrySender(options.apiUrl, options.fetch, { timeoutMs: options.requestTimeoutMs }),
    persistence,
    tab: options.tabs,
    backoff: options.backoff,
    onState: (mutation, state) => states.queued(mutation, state),
    onAdopted: (entry, outcomes) => writer?.restored(entry, outcomes),
  });
  writer = createWriter({ outbox, engine, states, confirmWithinMs: options.confirmWithinMs });
  const imports = createImports({
    outbox,
    engine,
    states,
    confirmWithinMs: options.confirmWithinMs,
  });
  // Captures have a lane of their own: each waits for the edits made before it, and none holds up the edits after.
  const sendCapture = entrySender(options.apiUrl, options.fetch, {
    timeoutMs: options.captureTimeoutMs ?? 120_000,
  });
  let captures: Captures | undefined;
  const captureOutbox = createOutbox({
    clock,
    lane: "capture",
    send: async (entry) => {
      await outbox.answeredBefore(entry.createdAt);
      return sendCapture(entry);
    },
    persistence,
    tab: options.tabs,
    backoff: options.backoff,
    onState: (mutation, state) => states.queued(mutation, state),
    onAdopted: (entry, outcomes) => captures?.restored(entry, outcomes),
  });
  captures = createCaptures({ outbox: captureOutbox, engine, states });
  /** Takes over gone tabs' unsent writes, lane by lane: a gone tab's lock is taken only when free. */
  const adopt = async () => {
    await outbox.adopt();
    await captureOutbox.adopt();
  };
  /** Sends what went unanswered at once, in both lanes, rather than after its backoff. */
  const wake = () => {
    outbox.wake();
    captureOutbox.wake();
  };
  // A connection that is back is the moment to retry what went unanswered.
  engine.onStatus((status) => {
    if (status === "live") wake();
  });
  // The leader keeps looking for writes that tabs closed meanwhile left behind.
  let adopting: ReturnType<typeof setInterval> | undefined;
  engine.onLead(() => {
    void adopt();
    // A tab can lead again after another took the lead from it (TON-137): one timer, not one per lead.
    clearInterval(adopting);
    adopting = setInterval(() => void adopt(), adoptEveryMs);
  });
  const albums = createAlbumCollection({ engine, writer });
  const containers = createContainerCollection({ engine, writer });
  const memberships = createMembershipCollection({ engine, writer });
  const links = createLinkCollection({ engine, writer });
  const fields = createFieldCollection({ engine, writer });
  const fieldValues = createFieldValueCollection({ engine, writer });
  const views = personal?.views ?? createViewCollection({ engine, writer });
  const defaults = personal?.defaults ?? createDefaultsCollection({ engine, writer });
  const positions = personal?.positions ?? createPositionCollection({ engine });
  const trashUnits = personal?.trashUnits ?? createTrashUnitCollection({ engine });
  const references = personal?.references ?? createReferenceCollection({ engine });
  // After the collections, so a listener hears of a change once its record is in them.
  const elsewhere = createChangesElsewhere({ engine, states });

  async function stop(): Promise<void> {
    clearInterval(adopting);
    elsewhere.stop();
    engine.stop();
    outbox.stop();
    captureOutbox.stop();
    options.tabs?.close();
    await Promise.all([
      albums.cleanup(),
      containers.cleanup(),
      memberships.cleanup(),
      links.cleanup(),
      fields.cleanup(),
      fieldValues.cleanup(),
      // The person's own records belong to their own client, which cleans them up.
      ...(personal
        ? []
        : [
            views.cleanup(),
            defaults.cleanup(),
            positions.cleanup(),
            trashUnits.cleanup(),
            references.cleanup(),
          ]),
    ]);
  }

  return {
    engine,
    outbox,
    states,
    albums,
    containers,
    memberships,
    links,
    fields,
    fieldValues,
    views,
    defaults,
    positions,
    trashUnits,
    /** Shared with me: which shared folders and lists the person keeps (TON-68). */
    references,
    /** Moves folders and lists to Trash, and recovers them (TON-55). */
    trash: createTrash({ albums, containers, memberships, trashUnits, writer }),
    /** Writes one move in a view: each item's new key, or null to clear its place (TS-16). */
    arrange: personal?.arrange ?? createArrange({ positions, writer }),
    elsewhere,
    /** Sends captures (TON-45). */
    captures,
    /** Sends an album list's imports (FR-02.13). */
    imports,
    /** Loads the kept conflicts, takes over gone tabs' unsent writes, and connects. */
    start(): void {
      void states.restore();
      void adopt();
      engine.start();
    },
    stop,
    /**
     * Connects and resends at once, in both lanes, rather than after the current delay: for when the browser is
     * back online, or the page back on screen after a phone froze it (TON-137).
     */
    resume(): void {
      engine.reconnect();
      wake();
    },
    /** The writes not yet answered: what signing out would discard. */
    get unsent(): number {
      return outbox.queued.length + captureOutbox.queued.length;
    },
    /**
     * Resolves once the writes queued so far are answered, the session ends, or `ms` pass: for a client about to stop
     * with writes still on their way, such as a share the person leaves. What isn't sent by then stays kept, for the
     * next client of the same collection to adopt (TS-22).
     */
    settle(ms: number): Promise<void> {
      if (outbox.queued.length + captureOutbox.queued.length === 0) return Promise.resolve();
      const now = Date.now();
      return new Promise<void>((resolve) => {
        const timer = setTimeout(finish, ms);
        const off = engine.onStatus((status) => {
          if (status === "signed_out" || status === "stopped") finish();
        });
        void Promise.all([outbox.answeredBefore(now), captureOutbox.answeredBefore(now)]).then(() =>
          finish(),
        );
        function finish() {
          clearTimeout(timer);
          off();
          resolve();
        }
      });
    },
    /** Stops, and deletes what this browser keeps for the account, as signing out does. */
    async clear(): Promise<void> {
      await stop();
      await persistence.clear();
    },
  };
}

/** The browser's fetch, with the session cookie on every request to the API (TS-08). */
export const browserFetch: Fetch = (url, init) => fetch(url, { ...init, credentials: "include" });
