// The browser's copy of the person's own collection (TS-24, TON-288): the last bootstrap, as the JSON text the server
// sent, and every change received after it. A workspace opened again shows the copy at once and streams from its
// `seq`, so it downloads what changed meanwhile rather than the whole collection.
// - The bootstrap is one record and each change another, keyed by its `seq`: reading one string and parsing it is
//   much faster than reading a record per row, and a change is one small put.
// - Every write is one transaction that reads the copy's `seq` first. A change applies only right after it, and a
//   bootstrap only over an older copy. Each of the account's tabs writes what it receives; the first to arrive wins,
//   and the others find it done. A gap leaves no copy, and the next bootstrap writes a whole one.
// - A copy of another shape (`copyVersion`), older than the change log reaches (`syncRetentionMs`), or holding more
//   than `maxChanges` changes isn't used: the next bootstrap writes a new one.
// - A `reset` clears the copy (`clear`): its cursor may be one the server doesn't know, as after the server's data
//   was restored, so the bootstrap after it writes a whole copy even at a lower `seq`.
// - It lives in the account's database (persistence.ts), so signing out and deleting the account delete it with the
//   rest (`clearBrowserCopy`). Being signed out deletes it too (`forget`). Once deleted, it writes nothing more.

import { z } from "zod";

import {
  bootstrapSchema,
  changeSchema,
  fieldValueKey,
  membershipKey,
  positionKey,
  serviceLinkKey,
  syncRetentionMs,
  type Bootstrap,
  type Change,
} from "@tonaris/domain";

import { openAccountDatabase, syncDatabaseName } from "./persistence";

export type StoredCopy = {
  /** The copy as a snapshot at its `seq`, or undefined when there is none this version can use. */
  load(): Promise<Bootstrap | undefined>;
  /** Replaces the copy with a bootstrap, as the JSON text the server sent, unless the copy is already newer. */
  replace(seq: number, text: string): void;
  /** Applies a change received in `seq` order. */
  apply(change: Change): void;
  /** Deletes the copy, after a `reset`: the next bootstrap writes a whole one. */
  clear(): void;
  /** Deletes the copy and writes nothing more, as when the session has ended. */
  forget(): Promise<void>;
  /** Resolves once every write asked for so far is done. */
  settled(): Promise<void>;
};

type Entity = Change["entity"];
type RowOf<E extends Entity> = NonNullable<Extract<Change, { entity: E }>["data"]>;
type ListPart = Exclude<keyof Bootstrap, "seq" | "defaults">;

/** Each entity's part of a snapshot, and the key its changes give a row (`Change["id"]`). */
const parts: {
  [E in Exclude<Entity, "defaults">]: { part: ListPart; key: (row: RowOf<E>) => string };
} = {
  album: { part: "albums", key: (row) => row.id },
  container: { part: "containers", key: (row) => row.id },
  membership: { part: "memberships", key: (row) => membershipKey(row.listId, row.albumId) },
  link: { part: "links", key: (row) => serviceLinkKey(row.albumId, row.service) },
  field: { part: "fields", key: (row) => row.id },
  fieldValue: { part: "fieldValues", key: (row) => fieldValueKey(row.albumId, row.fieldId) },
  view: { part: "views", key: (row) => row.viewKey },
  position: { part: "positions", key: (row) => positionKey(row.viewKey, row.itemId) },
  trashUnit: { part: "trashUnits", key: (row) => row.id },
  reference: { part: "references", key: (row) => row.containerId },
};

/**
 * What a copy was written for: the snapshot's shape, and `format`, raised when what a field means changes without its
 * shape. A copy written for another isn't used, so a deploy that changes either loads the collection once.
 */
const format = 1;
export const copyVersion = `${format}:${hash(JSON.stringify(z.toJSONSchema(bootstrapSchema, { unrepresentable: "any" })))}`;

/** Changes a copy may hold on top of its bootstrap; past this, opening again loads the collection afresh. */
export const maxChanges = 10_000;

/** The copy's bookkeeping: its bootstrap's `seq` (`base`), the last change's (`seq`), and when it was last written. */
const metaSchema = z.object({
  base: z.int().nonnegative(),
  seq: z.int().nonnegative(),
  version: z.string(),
  savedAt: z.number(),
});
type Meta = z.infer<typeof metaSchema>;
type Stores = { rows: IDBObjectStore; meta: IDBObjectStore };

/** Reads the meta, then runs `then` with it, or undefined if there is none, in the same transaction. */
function withMeta(stores: Stores, then: (current: Meta | undefined) => void) {
  const reading = stores.meta.get("copy");
  reading.addEventListener("success", () => then(metaSchema.safeParse(reading.result).data));
}

function clearAll({ rows, meta }: Stores) {
  rows.clear();
  meta.clear();
}

/** The bootstrap's record; the changes' keys are their `seq`, numbers, which sort before it. */
const snapshotKey = "snapshot";

export function indexedDbStoredCopy(accountId: string, now: () => number = Date.now): StoredCopy {
  const name = syncDatabaseName(accountId);
  let opened: Promise<IDBDatabase> | undefined;
  /** Set once the copy is deleted: by `forget`, or when another tab deletes the database. */
  let gone = false;
  const database = () =>
    (opened ??= openAccountDatabase(name, (deleted) => {
      opened = undefined;
      if (deleted) gone = true;
    }));
  let queue: Promise<void> = Promise.resolve();
  let pending: Change[] = [];
  let flushing: ReturnType<typeof setTimeout> | undefined;

  /** Runs `write` after the writes before it; a failed write leaves the copy as its transaction found it. */
  const enqueue = (write: () => Promise<void>) => {
    queue = queue.then(() => (gone ? undefined : write().catch(() => undefined)));
  };

  async function transaction(mode: IDBTransactionMode, act: (stores: Stores) => void) {
    const tx = (await database()).transaction(["copy", "copyMeta"], mode);
    act({ rows: tx.objectStore("copy"), meta: tx.objectStore("copyMeta") });
    await new Promise<void>((resolve, reject) => {
      tx.addEventListener("complete", () => resolve());
      tx.addEventListener("error", () => reject(tx.error));
      tx.addEventListener("abort", () => reject(tx.error));
    });
  }

  function flush() {
    flushing = undefined;
    const changes = pending;
    pending = [];
    enqueue(() =>
      transaction("readwrite", (stores) =>
        withMeta(stores, (current) => {
          if (!current || current.version !== copyVersion) return;
          let seq = current.seq;
          for (const change of changes) {
            if (change.seq <= seq) continue;
            if (change.seq !== seq + 1) {
              // A change went missing: no copy is better than a wrong one.
              stores.meta.delete("copy");
              return;
            }
            stores.rows.put(change, change.seq);
            seq = change.seq;
          }
          stores.meta.put({ ...current, seq, savedAt: now() } satisfies Meta, "copy");
        }),
      ),
    );
  }

  return {
    async load() {
      if (gone) return undefined;
      try {
        let meta: Meta | undefined;
        let text: unknown;
        let stored: unknown = [];
        await transaction("readonly", (stores) =>
          withMeta(stores, (current) => {
            meta = current;
            if (!usable(meta, now())) return;
            const snapshot = stores.rows.get(snapshotKey);
            snapshot.addEventListener("success", () => (text = snapshot.result));
            if (meta.seq === meta.base) return;
            const after = stores.rows.getAll(IDBKeyRange.bound(meta.base + 1, meta.seq));
            after.addEventListener("success", () => (stored = after.result));
          }),
        );
        if (!meta || !usable(meta, now()) || typeof text !== "string") return undefined;
        const changes = changeSchema.array().parse(stored);
        if (changes.length !== meta.seq - meta.base) return undefined;
        return withChanges(bootstrapSchema.parse(JSON.parse(text)), changes);
      } catch {
        return undefined;
      }
    },

    replace(seq, text) {
      enqueue(() =>
        transaction("readwrite", (stores) =>
          withMeta(stores, (current) => {
            if (current?.version === copyVersion && current.seq >= seq) return;
            clearAll(stores);
            stores.rows.put(text, snapshotKey);
            stores.meta.put(
              { base: seq, seq, version: copyVersion, savedAt: now() } satisfies Meta,
              "copy",
            );
          }),
        ),
      );
    },

    apply(change) {
      if (gone) return;
      pending.push(change);
      flushing ??= setTimeout(flush, 100);
    },

    clear() {
      clearTimeout(flushing);
      flushing = undefined;
      pending = [];
      enqueue(() => transaction("readwrite", clearAll));
    },

    async forget() {
      clearTimeout(flushing);
      flushing = undefined;
      pending = [];
      // Deleted with the database already, as signing out does: opening it again would only make it anew.
      if (gone) return;
      gone = true;
      await queue;
      try {
        await transaction("readwrite", clearAll);
      } catch {
        // Nothing left to delete.
      }
    },

    async settled() {
      if (flushing) {
        clearTimeout(flushing);
        flush();
      }
      await queue;
    },
  };
}

function usable(meta: Meta | undefined, now: number): meta is Meta {
  return (
    meta !== undefined &&
    meta.version === copyVersion &&
    now - meta.savedAt < syncRetentionMs &&
    meta.seq - meta.base <= maxChanges
  );
}

/** `snapshot` with `changes`, received in `seq` order after it, applied: the copy as it stands. */
export function withChanges(snapshot: Bootstrap, changes: readonly Change[]): Bootstrap {
  const rows = new Map<ListPart, Map<string, unknown>>();
  for (const change of changes) {
    if (change.entity === "defaults") {
      if (change.data) snapshot.defaults = change.data;
      continue;
    }
    // Each entity's key takes that entity's rows, which its part holds; TypeScript can't join the two for a union.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const { part, key } = parts[change.entity] as { part: ListPart; key: (row: unknown) => string };
    let byKey = rows.get(part);
    if (!byKey) {
      byKey = new Map((snapshot[part] as unknown[]).map((row) => [key(row), row]));
      rows.set(part, byKey);
    }
    if (change.data === null) byKey.delete(change.id);
    else byKey.set(change.id, change.data);
  }
  for (const [part, byKey] of rows)
    (snapshot as Record<ListPart, unknown[]>)[part] = [...byKey.values()];
  // The bootstrap lists Trash oldest first.
  if (rows.has("trashUnits"))
    snapshot.trashUnits.sort((a, b) => a.deletedAt.localeCompare(b.deletedAt));
  snapshot.seq = changes.at(-1)?.seq ?? snapshot.seq;
  return snapshot;
}

/** FNV-1a, 32 bits, as hex: enough to tell two schemas apart. */
function hash(text: string): string {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value.toString(16).padStart(8, "0");
}

/** A copy kept in memory, by the same rules: for the Bun tests, which have no IndexedDB. */
export function memoryStoredCopy(): StoredCopy & { readonly seq: number | undefined } {
  let copy: { base: number; text: string; changes: Change[] } | undefined;
  let gone = false;
  const seqOf = (of: NonNullable<typeof copy>) => of.changes.at(-1)?.seq ?? of.base;
  return {
    get seq() {
      return copy && seqOf(copy);
    },
    load() {
      if (!copy || gone || copy.changes.length > maxChanges) return Promise.resolve(undefined);
      const snapshot = bootstrapSchema.parse(JSON.parse(copy.text));
      return Promise.resolve(withChanges(snapshot, structuredClone(copy.changes)));
    },
    replace(seq, text) {
      if (gone || (copy && seqOf(copy) >= seq)) return;
      copy = { base: seq, text, changes: [] };
    },
    apply(change) {
      if (gone || !copy || change.seq <= seqOf(copy)) return;
      if (change.seq !== seqOf(copy) + 1) {
        copy = undefined;
        return;
      }
      copy.changes.push(structuredClone(change));
    },
    clear() {
      copy = undefined;
    },
    forget() {
      gone = true;
      copy = undefined;
      return Promise.resolve();
    },
    settled: () => Promise.resolve(),
  };
}
