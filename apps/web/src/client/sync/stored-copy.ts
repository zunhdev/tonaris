// The browser's copy of the person's own collection (TS-24, TON-288): what the last bootstrap and the changes after it
// left, at the `seq` they reached. A workspace opened again shows the copy at once and streams from its `seq`, so it
// downloads what changed meanwhile rather than the whole collection.
// - One record per row, keyed by its entity and the ID its changes carry (`album:{id}`), so a change is one put or
//   one delete, and each entity's rows are one key range.
// - Every write is one transaction that reads the copy's `seq` first. A change applies only right after it, and a
//   snapshot only over an older copy. Each of the account's tabs writes what it receives; the first to arrive wins,
//   and the others find it done. A gap leaves no copy, and the next bootstrap writes a whole one.
// - A `reset` clears the copy (`clear`): its cursor may be one the server doesn't know, as after the server's data
//   was restored, so the bootstrap after it writes a whole copy even at a lower `seq`.
// - A copy of another shape (`copyVersion`), or older than the change log reaches (`syncRetentionMs`), isn't used.
// - It lives in the account's database (persistence.ts), so signing out and deleting the account delete it with the
//   rest (`clearBrowserCopy`). Being signed out deletes it too (`forget`). Once deleted, it writes nothing more.

import { z } from "zod";

import {
  bootstrapSchema,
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
  /** Replaces the copy with a bootstrap's snapshot, unless the copy is already newer. */
  replace(snapshot: Bootstrap): void;
  /** Applies a change received in `seq` order. */
  apply(change: Change): void;
  /** Deletes the copy, after a `reset`: the next snapshot writes a whole one. */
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
const listEntities = Object.keys(parts) as Exclude<Entity, "defaults">[];

/** The defaults are one record; their changes carry the account's ID. */
const defaultsKey = "defaults";

/**
 * What a copy was written for: the snapshot's shape, and `format`, raised when what a field means changes without its
 * shape. A copy written for another isn't used, so a deploy that changes either loads the collection once.
 */
const format = 1;
export const copyVersion = `${format}:${hash(JSON.stringify(z.toJSONSchema(bootstrapSchema, { unrepresentable: "any" })))}`;

type Meta = { seq: number; version: string; savedAt: number };

const recordKey = (entity: Entity, id: string) => `${entity}:${id}`;
const range = (entity: Entity) => IDBKeyRange.bound(`${entity}:`, `${entity};`, false, true);

/** A change's record key, or the defaults'. */
const changeKey = (change: Change) =>
  change.entity === "defaults"
    ? recordKey("defaults", defaultsKey)
    : recordKey(change.entity, change.id);

/** Rows written per request batch; each batch starts from the last one's success, so the page can paint between. */
const chunk = 2_000;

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

  async function transaction(
    mode: IDBTransactionMode,
    act: (stores: { rows: IDBObjectStore; meta: IDBObjectStore }) => void,
  ) {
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
      transaction("readwrite", ({ rows, meta }) => {
        const reading = meta.get("copy") as IDBRequest<Meta | undefined>;
        reading.addEventListener("success", () => {
          const current = reading.result;
          if (!current || current.version !== copyVersion) return;
          let seq = current.seq;
          for (const change of changes) {
            if (change.seq <= seq) continue;
            if (change.seq !== seq + 1) {
              // A change went missing: no copy is better than a wrong one.
              meta.delete("copy");
              return;
            }
            if (change.data === null) rows.delete(changeKey(change));
            else rows.put(change.data, changeKey(change));
            seq = change.seq;
          }
          meta.put({ seq, version: copyVersion, savedAt: now() } satisfies Meta, "copy");
        });
      }),
    );
  }

  return {
    async load() {
      if (gone) return undefined;
      try {
        let meta: Meta | undefined;
        const found = new Map<Entity, unknown[]>();
        await transaction("readonly", ({ rows, meta: metas }) => {
          const reading = metas.get("copy") as IDBRequest<Meta | undefined>;
          reading.addEventListener("success", () => {
            meta = reading.result;
            if (!usable(meta, now())) return;
            for (const entity of [...listEntities, "defaults" as const]) {
              const all = rows.getAll(range(entity));
              all.addEventListener("success", () => found.set(entity, all.result));
            }
          });
        });
        if (!meta || !usable(meta, now())) return undefined;
        const [defaults] = found.get("defaults") ?? [];
        if (!defaults) return undefined;
        const snapshot = { seq: meta.seq, defaults } as Bootstrap;
        for (const entity of listEntities) {
          (snapshot as Record<ListPart, unknown[]>)[parts[entity].part] = found.get(entity) ?? [];
        }
        // The bootstrap lists Trash oldest first; the keys are the units' IDs.
        snapshot.trashUnits.sort((a, b) => a.deletedAt.localeCompare(b.deletedAt));
        return snapshot;
      } catch {
        return undefined;
      }
    },

    replace(snapshot) {
      enqueue(() =>
        transaction("readwrite", ({ rows, meta }) => {
          const reading = meta.get("copy") as IDBRequest<Meta | undefined>;
          reading.addEventListener("success", () => {
            const current = reading.result;
            if (current?.version === copyVersion && current.seq >= snapshot.seq) return;
            rows.clear();
            const records = recordsOf(snapshot);
            const putFrom = (from: number) => {
              const end = Math.min(records.length, from + chunk);
              let last: IDBRequest | undefined;
              for (let index = from; index < end; index += 1) {
                const [key, row] = records[index]!;
                last = rows.put(row, key);
              }
              if (end < records.length && last)
                last.addEventListener("success", () => putFrom(end));
              else
                meta.put(
                  { seq: snapshot.seq, version: copyVersion, savedAt: now() } satisfies Meta,
                  "copy",
                );
            };
            putFrom(0);
          });
        }),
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
      enqueue(() =>
        transaction("readwrite", ({ rows, meta }) => {
          rows.clear();
          meta.clear();
        }),
      );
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
        await transaction("readwrite", ({ rows, meta }) => {
          rows.clear();
          meta.clear();
        });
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
  return meta !== undefined && meta.version === copyVersion && now - meta.savedAt < syncRetentionMs;
}

/** A snapshot's rows as records, each with its key. */
function recordsOf(snapshot: Bootstrap): [string, unknown][] {
  const records: [string, unknown][] = [[recordKey("defaults", defaultsKey), snapshot.defaults]];
  for (const entity of listEntities) {
    const { part, key } = parts[entity] as { part: ListPart; key: (row: unknown) => string };
    for (const row of snapshot[part]) records.push([recordKey(entity, key(row)), row]);
  }
  return records;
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
  let copy: { seq: number; rows: Map<string, unknown> } | undefined;
  let gone = false;
  return {
    get seq() {
      return copy?.seq;
    },
    load() {
      if (!copy || gone) return Promise.resolve(undefined);
      const snapshot = structuredClone({ seq: copy.seq, rows: copy.rows });
      const [defaults] = rowsOf(snapshot.rows, "defaults");
      if (!defaults) return Promise.resolve(undefined);
      const loaded = { seq: snapshot.seq, defaults } as Bootstrap;
      for (const entity of listEntities) {
        (loaded as Record<ListPart, unknown[]>)[parts[entity].part] = rowsOf(snapshot.rows, entity);
      }
      return Promise.resolve(loaded);
    },
    replace(snapshot) {
      if (gone || (copy && copy.seq >= snapshot.seq)) return;
      copy = { seq: snapshot.seq, rows: new Map(structuredClone(recordsOf(snapshot))) };
    },
    apply(change) {
      if (gone || !copy || change.seq <= copy.seq) return;
      if (change.seq !== copy.seq + 1) {
        copy = undefined;
        return;
      }
      if (change.data === null) copy.rows.delete(changeKey(change));
      else copy.rows.set(changeKey(change), structuredClone(change.data));
      copy.seq = change.seq;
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

const rowsOf = (rows: Map<string, unknown>, entity: Entity) =>
  [...rows.entries()]
    .filter(([key]) => key.startsWith(`${entity}:`))
    .toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, row]) => row);
