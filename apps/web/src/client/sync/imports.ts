// Sending imports (FR-02.13, TS-137): the albums of an album list, each one `album.import`, sent together as one
// request in the main lane, since none waits for a provider, and reported as one batch (FR-02.11, DS-84). Each is
// tracked like any write, so its state shows in its row, Activity and the report. An import has no optimistic
// record: whether it creates an album or reuses one is the server's to say, and the stream brings the album, so a
// confirmed one settles once the stream has delivered it.

import { uuidv7, type AlbumImportArgs, type Mutation, type Outcome } from "@tonaris/domain";

import type { SyncEngine } from "./engine";
import type { Outbox } from "./outbox";
import type { OutboxItem } from "./persistence";
import type { SaveStates } from "./save-states";
import { envelope } from "./writes";

/** What an import is asked with; `albumId` is made when not given, as for a new album (TS-10). */
export type ImportRequest = Omit<AlbumImportArgs, "albumId"> & { albumId?: string };

export type Imports = ReturnType<typeof createImports>;

export function createImports({
  outbox,
  engine,
  states,
  confirmWithinMs = 15_000,
}: {
  /** The main lane. */
  outbox: Outbox;
  engine: SyncEngine;
  states: SaveStates;
  /** How long an import may take to reach the stream before it shows as unconfirmed (TS-24). */
  confirmWithinMs?: number;
}) {
  /** Settles each import from its outcome: the confirmed ones once the stream has delivered them all. */
  async function settle(items: readonly OutboxItem[], outcomes: readonly Outcome[]): Promise<void> {
    const seq = Math.max(
      0,
      ...outcomes.map((outcome) => (outcome.status === "confirmed" ? outcome.seq : 0)),
    );
    if (seq > 0) await engine.awaitSeq(seq);
    for (const [index, { mutation }] of items.entries()) {
      const outcome = outcomes[index];
      if (outcome) states.settle(mutation.mutationId, outcome);
    }
  }

  /**
   * Imports each request, in the order given, as one request reported as one batch when there are several, or joining
   * the report a retry is made from. Answers the writes.
   */
  function send(requests: readonly ImportRequest[]): Mutation[] {
    if (requests.length === 0) return [];
    const batch = states.batchFor(requests.length);
    const items: OutboxItem[] = requests.map(({ albumId = uuidv7(), ...rest }) => ({
      mutation: envelope("album.import", { albumId, ...rest }),
      key: albumId,
    }));
    for (const { mutation, key } of items) states.track(mutation, key, "pending", batch);
    const late = setTimeout(() => {
      for (const { mutation } of items) states.unconfirmed(mutation.mutationId);
    }, confirmWithinMs);
    void outbox
      .enqueue(items)
      .then((outcomes) => settle(items, outcomes))
      .finally(() => clearTimeout(late));
    return items.map((item) => item.mutation);
  }

  return { send };
}
