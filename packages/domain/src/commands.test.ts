// The album commands against an in-memory store: authorization, required information and field-level
// compare-and-set (TS-21). The database layer runs the same commands inside the owner's write lock (TS-20).

import { describe, expect, test } from "bun:test";

import type { Album, AlbumFields } from "./albums";
import { runCommand } from "./commands";
import { uuidv7 } from "./ids";
import type { Principal } from "./principals";
import type { Mutation } from "./sync";
import { memoryStore as memoryCollection } from "./testing";

const owner = uuidv7();
const anna: Principal = { kind: "user", userId: owner, role: "user", client: "web" };
const other: Principal = { kind: "user", userId: uuidv7(), role: "user", client: "web" };

function memoryStore(albums: (Album & { ownerId: string })[] = []) {
  const memory = memoryCollection({ albums });
  return { store: memory.store, rows: memory.albums };
}

const kindOfBlue = (values: Partial<AlbumFields> = {}): Album => ({
  id: uuidv7(),
  title: "Kind of Blue",
  artistCredit: "Miles Davis",
  releaseType: "album",
  isLive: false,
  originalYear: 1959,
  recordingYearStart: 1959,
  recordingYearEnd: 1959,
  artworkUrl: null,
  ...values,
});

const create = (args: Album): Mutation => ({ mutationId: uuidv7(), name: "album.create", args });

const update = (id: string, args: Partial<AlbumFields>, base: Partial<AlbumFields>): Mutation => ({
  mutationId: uuidv7(),
  name: "album.update",
  args: { id, ...args },
  base,
});

describe("album.create", () => {
  test("adds the album with the client's ID and logs the insert", async () => {
    const { store, rows } = memoryStore();
    const album = kindOfBlue();
    const result = await runCommand(create(album), { principal: anna, store });
    expect(result).toEqual({
      status: "applied",
      changes: [{ entity: "album", id: album.id, op: "insert", data: album }],
    });
    expect(rows.get(album.id)).toEqual({ ...album, ownerId: owner, trashed: false });
  });

  test("needs a title, an artist and the applicable year (FR-02.6)", async () => {
    const { store, rows } = memoryStore();
    const result = await runCommand(
      create(
        kindOfBlue({
          title: "  ",
          artistCredit: "",
          originalYear: null,
          recordingYearStart: null,
          recordingYearEnd: null,
        }),
      ),
      { principal: anna, store },
    );
    expect(result.status).toBe("failed");
    if (result.status !== "failed") return;
    expect(result.code).toBe("required_missing");
    expect(result.problem.status).toBe(422);
    expect(result.problem.errors?.map((error) => error.path)).toEqual([
      "title",
      "artistCredit",
      "originalYear",
    ]);
    expect(rows.size).toBe(0);
  });

  test("takes a live album's recording year as its year, and leaves its original year unknown", async () => {
    const { store, rows } = memoryStore();
    const live = kindOfBlue({
      isLive: true,
      originalYear: null,
      recordingYearStart: 1964,
      recordingYearEnd: 1964,
    });
    expect((await runCommand(create(live), { principal: anna, store })).status).toBe("applied");
    expect(rows.get(live.id)?.originalYear).toBeNull();
  });

  test("takes a recording year as the year of an album that isn't live, or isn't known to be (TON-326)", async () => {
    const { store, rows } = memoryStore();
    for (const isLive of [false, null]) {
      const album = kindOfBlue({
        isLive,
        originalYear: null,
        recordingYearStart: 1963,
        recordingYearEnd: 1963,
      });
      // oxlint-disable-next-line no-await-in-loop
      const result = await runCommand(create(album), { principal: anna, store });
      expect(result.status).toBe("applied");
      expect(rows.get(album.id)?.originalYear).toBeNull();
    }
  });

  test("never duplicates an album created again (FR-13.5)", async () => {
    const album = kindOfBlue();
    const { store, rows } = memoryStore([{ ...album, ownerId: owner }]);

    const same = await runCommand(create(album), { principal: anna, store });
    expect(same).toEqual({ status: "applied", changes: [] });

    const different = await runCommand(create({ ...album, title: "Sketches of Spain" }), {
      principal: anna,
      store,
    });
    expect(different).toEqual({
      status: "conflict",
      conflicts: [{ field: "title", current: "Kind of Blue", attempted: "Sketches of Spain" }],
    });
    expect(rows.get(album.id)?.title).toBe("Kind of Blue");
  });

  test("refuses an ID another account uses, and guests and read-only connections", async () => {
    const album = kindOfBlue();
    const { store } = memoryStore([
      { ...album, ownerId: other.kind === "user" ? other.userId : "" },
    ]);
    const taken = await runCommand(create(album), { principal: anna, store });
    expect(taken.status === "failed" && taken.code).toBe("validation_failed");

    const guest: Principal = { kind: "guest", linkId: uuidv7(), rootId: uuidv7() };
    const readOnly: Principal = { kind: "mcp", userId: owner, grantId: "g1", mode: "read_only" };
    for (const principal of [guest, readOnly]) {
      // oxlint-disable-next-line no-await-in-loop
      const result = await runCommand(create(kindOfBlue()), { principal, store });
      expect(result.status === "failed" && result.code).toBe("permission_denied");
    }
  });
});

function saved(values: Partial<AlbumFields> = {}) {
  const album = kindOfBlue(values);
  return { album, ...memoryStore([{ ...album, ownerId: owner }]) };
}

describe("album.update: field-level compare-and-set (TS-21)", () => {
  test("applies a change whose base matches and logs the whole record", async () => {
    const { album, store, rows } = saved();
    const result = await runCommand(
      update(album.id, { title: "Kind of Blue (Legacy)" }, { title: "Kind of Blue" }),
      { principal: anna, store },
    );
    expect(result).toEqual({
      status: "applied",
      changes: [
        {
          entity: "album",
          id: album.id,
          op: "update",
          data: { ...album, title: "Kind of Blue (Legacy)" },
        },
      ],
    });
    expect(rows.get(album.id)?.title).toBe("Kind of Blue (Legacy)");
  });

  test("logs the album as clients hold it, without what only the store keeps", async () => {
    const album = kindOfBlue();
    const memory = memoryCollection({ albums: [{ ...album, ownerId: owner }] });
    const stored = { ...memory.store };
    // A store may read more of the row than clients hold, such as its release group.
    memory.store.findAlbum = async (id) => {
      const found = await stored.findAlbum(id);
      const row = found && { ...found, releaseGroupId: uuidv7() };
      return row;
    };
    const result = await runCommand(
      update(album.id, { title: "Kind of Blue (Legacy)" }, { title: "Kind of Blue" }),
      { principal: anna, store: memory.store },
    );
    const [change] = result.status === "applied" ? result.changes : [];
    expect(Object.keys(change?.data ?? {}).toSorted()).toEqual(Object.keys(album).toSorted());
  });

  test("keeps the newer saved value and reports current, attempted and base (FR-09.4)", async () => {
    const { album, store, rows } = saved();
    await runCommand(update(album.id, { title: "A" }, { title: "Kind of Blue" }), {
      principal: anna,
      store,
    });
    const stale = await runCommand(
      update(
        album.id,
        { title: "B", originalYear: 1960 },
        { title: "Kind of Blue", originalYear: 1959 },
      ),
      { principal: anna, store },
    );
    expect(stale).toEqual({
      status: "conflict",
      conflicts: [{ field: "title", current: "A", attempted: "B", base: "Kind of Blue" }],
    });
    // Fields submitted together are one change: the year isn't applied either.
    expect(rows.get(album.id)).toMatchObject({ title: "A", originalYear: 1959 });
  });

  test("lets independent edits to different fields both succeed", async () => {
    const { album, store, rows } = saved();
    const first = await runCommand(update(album.id, { title: "A" }, { title: "Kind of Blue" }), {
      principal: anna,
      store,
    });
    const second = await runCommand(
      update(album.id, { originalYear: 1960 }, { originalYear: 1959 }),
      {
        principal: anna,
        store,
      },
    );
    expect([first.status, second.status]).toEqual(["applied", "applied"]);
    expect(rows.get(album.id)).toMatchObject({ title: "A", originalYear: 1960 });
  });

  test("compares nulls as values: clearing a field needs its prior value", async () => {
    const { album, store, rows } = saved();
    const result = await runCommand(
      update(album.id, { releaseType: null }, { releaseType: "album" }),
      {
        principal: anna,
        store,
      },
    );
    expect(result.status).toBe("applied");
    expect(rows.get(album.id)?.releaseType).toBeNull();
    const again = await runCommand(
      update(album.id, { releaseType: "ep" }, { releaseType: "album" }),
      {
        principal: anna,
        store,
      },
    );
    expect(again).toEqual({
      status: "conflict",
      conflicts: [{ field: "releaseType", current: null, attempted: "ep", base: "album" }],
    });
  });

  test("needs a base for exactly the changed fields", async () => {
    const { album, store } = saved();
    const missing = await runCommand(update(album.id, { title: "A" }, {}), {
      principal: anna,
      store,
    });
    const extra = await runCommand(
      update(album.id, { title: "A" }, { title: "Kind of Blue", originalYear: 1959 }),
      { principal: anna, store },
    );
    const nothing = await runCommand(update(album.id, {}, {}), { principal: anna, store });
    for (const result of [missing, extra, nothing]) {
      expect(result.status === "failed" && result.code).toBe("validation_failed");
    }
    expect(missing.status === "failed" && missing.problem.errors).toEqual([
      { path: "base.title", message: "Required" },
    ]);
  });

  test("rejects a change that would leave required information missing", async () => {
    const { album, store, rows } = saved();
    const result = await runCommand(
      update(album.id, { artistCredit: "" }, { artistCredit: "Miles Davis" }),
      {
        principal: anna,
        store,
      },
    );
    expect(result.status === "failed" && result.code).toBe("required_missing");
    expect(rows.get(album.id)?.artistCredit).toBe("Miles Davis");
  });

  test("rejects an edit that clears the only year", async () => {
    const { album, store, rows } = saved({ recordingYearStart: null, recordingYearEnd: null });
    const studio = await runCommand(
      update(album.id, { originalYear: null }, { originalYear: 1959 }),
      {
        principal: anna,
        store,
      },
    );
    expect(studio.status === "failed" && studio.code).toBe("required_missing");

    const live = kindOfBlue({ isLive: true, originalYear: null, recordingYearEnd: null });
    rows.set(live.id, { ...live, ownerId: owner, trashed: false });
    const cleared = await runCommand(
      update(live.id, { recordingYearStart: null }, { recordingYearStart: 1959 }),
      { principal: anna, store },
    );
    expect(cleared.status === "failed" && cleared.code).toBe("required_missing");
    expect(rows.get(album.id)?.originalYear).toBe(1959);
    expect(rows.get(live.id)?.recordingYearStart).toBe(1959);
  });

  test("refuses unknown albums and other people's", async () => {
    const { album, store } = saved();
    const unknown = await runCommand(update(uuidv7(), { title: "A" }, { title: "B" }), {
      principal: anna,
      store,
    });
    expect(unknown.status === "failed" && unknown.code).toBe("not_found");
    const foreign = await runCommand(update(album.id, { title: "A" }, { title: "Kind of Blue" }), {
      principal: other,
      store,
    });
    // Unshared, it is answered as missing, so nobody learns of it (FR-07.20).
    expect(foreign.status === "failed" && foreign.code).toBe("not_found");
  });
});
