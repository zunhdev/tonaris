// The browser's copy (TON-288): the stored changes applied to its bootstrap, and the rules the in-memory copy shares
// with IndexedDB's. The IndexedDB copy itself runs in the browser tests (sync-client.e2e.ts).

import { describe, expect, test } from "bun:test";

import {
  appAccountDefaults,
  membershipKey,
  uuidv7,
  type Album,
  type Bootstrap,
  type Change,
} from "@tonaris/domain";

import { memoryStoredCopy, withChanges } from "./stored-copy";

const album = (title: string): Album => ({
  id: uuidv7(),
  title,
  artistCredit: "Miles Davis",
  releaseType: "album",
  isLive: false,
  originalYear: 1959,
  recordingYearStart: null,
  recordingYearEnd: null,
  artworkUrl: null,
});

const empty = (seq: number): Bootstrap => ({
  seq,
  albums: [],
  containers: [],
  memberships: [],
  links: [],
  fields: [],
  fieldValues: [],
  views: [],
  positions: [],
  defaults: appAccountDefaults,
  trashUnits: [],
  references: [],
});

const albumChange = (seq: number, value: Album, op: "update" | "delete" = "update"): Change => ({
  seq,
  entity: "album",
  id: value.id,
  op,
  data: op === "delete" ? null : value,
  mutationId: null,
});

describe("withChanges (TON-288)", () => {
  test("upserts and deletes rows by the key their changes carry, and ends at the last change's seq", () => {
    const [kept, renamed, gone] = [album("Kind of Blue"), album("Milestones"), album("Sketches")];
    const listId = uuidv7();
    const snapshot = {
      ...empty(4),
      albums: [kept, renamed, gone],
      memberships: [{ listId, albumId: gone.id, addedAt: "2026-12-09T08:00:00.000Z" }],
    };
    const added = album("Porgy and Bess");
    const changes: Change[] = [
      albumChange(5, { ...renamed, title: "Milestones (Remastered)" }),
      albumChange(6, gone, "delete"),
      {
        seq: 7,
        entity: "membership",
        id: membershipKey(listId, gone.id),
        op: "delete",
        data: null,
        mutationId: null,
      },
      albumChange(8, added),
      {
        seq: 9,
        entity: "defaults",
        id: uuidv7(),
        op: "update",
        data: { ...appAccountDefaults, layout: "grid" },
        mutationId: null,
      },
    ];

    const copy = withChanges(snapshot, changes);
    expect(copy.seq).toBe(9);
    expect(copy.albums.map((each) => each.title).toSorted()).toEqual([
      "Kind of Blue",
      "Milestones (Remastered)",
      "Porgy and Bess",
    ]);
    expect(copy.memberships).toEqual([]);
    expect(copy.defaults.layout).toBe("grid");
  });

  test("with no changes, is the bootstrap as it was", () => {
    const snapshot = { ...empty(3), albums: [album("Kind of Blue")] };
    expect(withChanges(structuredClone(snapshot), [])).toEqual(snapshot);
  });
});

describe("the in-memory copy (TON-288)", () => {
  test("takes changes only in seq order: a gap leaves no copy, and an older bootstrap doesn't replace a newer copy", async () => {
    const stored = memoryStoredCopy();
    const first = album("Kind of Blue");
    stored.replace(2, JSON.stringify(empty(2)));
    stored.apply(albumChange(3, first));
    stored.apply(albumChange(3, first));
    expect(stored.seq).toBe(3);
    stored.replace(2, JSON.stringify(empty(2)));
    expect((await stored.load())?.albums).toEqual([first]);

    stored.apply(albumChange(5, album("Milestones")));
    expect(stored.seq).toBeUndefined();
    expect(await stored.load()).toBeUndefined();
  });
});
