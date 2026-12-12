// `album.import` against an in-memory store (FR-02.13, FR-02.6, FR-02.9, FR-07.19, FR-14.4, FR-15.2): one test per
// spec scenario, with the link the API would have read. The API's tests run it end to end.

import { describe, expect, test } from "bun:test";

import type { AlbumFields } from "./albums";
import type { CapturedLink } from "./capture";
import { runCommand, type CommandResult } from "./commands";
import type { StoredContainer } from "./containers";
import { uuidv7 } from "./ids";
import { maxAlbums } from "./limits";
import { failure } from "./outcomes";
import type { Principal } from "./principals";
import type { PreparedLink } from "./service-links";
import { changeSchema, mutationSchema, type Mutation } from "./sync";
import { memoryStore } from "./testing";

const owner = uuidv7();
const anna: Principal = { kind: "user", userId: owner, role: "user", client: "web" };
const now = new Date("2026-12-12T12:00:00.000Z");

const iowaLink: CapturedLink = {
  service: "tidal",
  url: "https://tidal.com/album/1705457",
  entityId: "1705457",
};
const iowaCover = "https://resources.tidal.com/images/aa/bb/cc/dd/1280x1280.jpg";
const iowa: AlbumFields = {
  title: "Iowa",
  artistCredit: "Slipknot",
  releaseType: "album",
  isLive: false,
  originalYear: 2001,
  recordingYearStart: null,
  recordingYearEnd: null,
};

const parsed = (link: CapturedLink = iowaLink): PreparedLink => ({ status: "parsed", link });

/** An album the owner saved. */
const saved = (
  values: Partial<AlbumFields & { trashed: boolean; artworkUrl: string | null }> = {},
) => ({
  id: uuidv7(),
  title: "Iowa",
  artistCredit: "Slipknot",
  releaseType: null,
  isLive: null,
  originalYear: 2001,
  recordingYearStart: null,
  recordingYearEnd: null,
  artworkUrl: null,
  ownerId: owner,
  ...values,
});

const list = (name: string): StoredContainer => ({
  id: uuidv7(),
  kind: "list",
  description: null,
  color: null,
  icon: null,
  parentId: null,
  name,
  ownerId: owner,
  trashed: false,
});

const importing = (
  listId: string | null,
  extra: Partial<Extract<Mutation, { name: "album.import" }>["args"]> = {},
): Extract<Mutation, { name: "album.import" }> => ({
  mutationId: uuidv7(),
  name: "album.import",
  args: {
    albumId: uuidv7(),
    link: iowaLink.url,
    listId,
    details: iowa,
    artworkUrl: iowaCover,
    ...extra,
  },
});

function setup(fill: Parameters<typeof memoryStore>[0] = {}) {
  const memory = memoryStore(fill);
  const run = (mutation: Mutation, link: PreparedLink | undefined = parsed(), principal = anna) =>
    runCommand(mutation, { principal, store: memory.store, now, link });
  const listsOf = (albumId: string) =>
    [...memory.memberships.values()]
      .filter((entry) => entry.albumId === albumId)
      .map((entry) => entry.listId)
      .toSorted();
  return { ...memory, run, listsOf };
}

function applied(result: CommandResult) {
  if (result.status !== "applied") throw new Error(`Expected applied, got ${result.status}`);
  for (const change of result.changes) changeSchema.parse({ seq: 1, mutationId: null, ...change });
  return result;
}

describe("album.import saves an album from the person's values (FR-02.13)", () => {
  test("a new album takes the values as the person's, the artwork and the link, in the list, with no release group", async () => {
    const slipknot = list("Slipknot");
    const t = setup({ containers: [slipknot] });
    const mutation = importing(slipknot.id);
    expect(mutationSchema.parse(mutation)).toEqual(mutation);

    const result = applied(await t.run(mutation));
    const { albumId } = mutation.args;
    expect(result.result).toEqual({
      albumId,
      match: "created",
      alreadyInList: false,
      keptLink: null,
    });
    expect(t.albums.get(albumId)).toMatchObject({ ...iowa, artworkUrl: iowaCover, trashed: false });
    expect(t.identities.get(albumId)).toEqual({ releaseGroupId: null });
    expect(t.links.get(`${albumId}:tidal`)).toEqual(iowaLink);
    expect(t.listsOf(albumId)).toEqual([slipknot.id]);
    // Every value is the person's (TS-15).
    const sources = [...(t.provenance.get(albumId)?.values() ?? [])].map((entry) => entry.source);
    expect(sources.length).toBeGreaterThan(0);
    expect(new Set(sources)).toEqual(new Set(["user"]));
    expect(result.changes.map((change) => change.entity)).toEqual(["album", "link", "membership"]);
  });

  test("without a list, a new album goes to Unsorted (FR-02.2)", async () => {
    const t = setup();
    const mutation = importing(null);
    applied(await t.run(mutation));
    expect(t.albums.has(mutation.args.albumId)).toBe(true);
    expect(t.listsOf(mutation.args.albumId)).toEqual([]);
  });

  test("an album with the same title and artist but another link is a new album: similarity never merges (FR-02.9)", async () => {
    const other = saved();
    const t = setup({
      albums: [other],
      links: [
        { albumId: other.id, service: "tidal", url: "https://tidal.com/album/1", entityId: "1" },
      ],
    });
    const mutation = importing(null);
    const result = applied(await t.run(mutation));
    expect(result.result).toMatchObject({ albumId: mutation.args.albumId, match: "created" });
    expect(t.albums.size).toBe(2);
  });
});

describe("album.import reuses the album with the same link (FR-02.13, FR-02.9, FR-14.4)", () => {
  test("it joins the list and keeps its values, getting only those it is missing", async () => {
    const mine = saved({ title: "Iowa (my title)" });
    const slipknot = list("Slipknot");
    const t = setup({
      albums: [mine],
      links: [{ albumId: mine.id, ...iowaLink }],
      containers: [slipknot],
    });

    const result = applied(await t.run(importing(slipknot.id)));
    expect(result.result).toEqual({
      albumId: mine.id,
      match: "reused",
      alreadyInList: false,
      keptLink: null,
    });
    expect(t.albums.size).toBe(1);
    expect(t.listsOf(mine.id)).toEqual([slipknot.id]);
    // Its title stays; the type, Live and artwork it lacked come from the import, as the person's.
    expect(t.albums.get(mine.id)).toMatchObject({
      title: "Iowa (my title)",
      releaseType: "album",
      isLive: false,
      artworkUrl: iowaCover,
    });
    expect(t.provenance.get(mine.id)?.get("artworkUrl")?.source).toBe("user");
    expect(result.changes.filter((change) => change.entity === "album")).toHaveLength(1);

    // Imported again, nothing more is filled, and it is already in the list.
    const again = applied(await t.run(importing(slipknot.id)));
    expect(again.result).toMatchObject({ albumId: mine.id, match: "reused", alreadyInList: true });
    expect(again.changes.filter((change) => change.entity === "album")).toEqual([]);
  });

  test("an album in Trash comes back with only the requested list", async () => {
    const mine = saved({ trashed: true, artworkUrl: "https://example.com/mine.jpg" });
    const old = list("Old list");
    const slipknot = list("Slipknot");
    const t = setup({
      albums: [mine],
      links: [{ albumId: mine.id, ...iowaLink }],
      containers: [old, slipknot],
      memberships: [
        { listId: old.id, albumId: mine.id, addedAt: now.toISOString(), ownerId: owner },
      ],
    });
    const result = applied(await t.run(importing(slipknot.id)));
    expect(result.result).toMatchObject({ albumId: mine.id, match: "restored" });
    expect(t.albums.get(mine.id)).toMatchObject({
      trashed: false,
      artworkUrl: "https://example.com/mine.jpg",
    });
    expect(t.listsOf(mine.id)).toEqual([slipknot.id]);
  });
});

describe("album.import checks the values first (FR-02.6, FR-03.4)", () => {
  test("values without a year, or artwork that isn't an https link, are refused, and nothing is saved", async () => {
    const mine = saved();
    const t = setup({ albums: [mine], links: [{ albumId: mine.id, ...iowaLink }] });
    const noYear = await t.run(importing(null, { details: { ...iowa, originalYear: null } }));
    expect(noYear).toMatchObject({ status: "failed", code: "required_missing" });
    const http = await t.run(importing(null, { artworkUrl: "http://example.com/cover.jpg" }));
    expect(http).toMatchObject({ status: "failed", code: "validation_failed" });
    expect(t.albums.get(mine.id)?.artworkUrl).toBeNull();
    expect(t.albums.size).toBe(1);
  });

  test("a link the API couldn't read is refused with its reason", async () => {
    const t = setup();
    const refused = failure(
      "unsupported_link",
      "Import takes album links, not track or playlist links.",
    );
    const result = await t.run(importing(null), { status: "failed", failure: refused });
    expect(result).toEqual(refused);
    expect(t.albums.size).toBe(0);
  });

  test("a new album past the album limit is refused; reusing one isn't (FR-15.2)", async () => {
    const mine = saved();
    const others = Array.from({ length: maxAlbums - 1 }, () => saved({ title: "Other" }));
    const t = setup({ albums: [mine, ...others], links: [{ albumId: mine.id, ...iowaLink }] });
    const fresh = await t.run(
      importing(null, { link: "https://tidal.com/album/2" }),
      parsed({ service: "tidal", url: "https://tidal.com/album/2", entityId: "2" }),
    );
    expect(fresh).toMatchObject({ status: "failed", code: "capacity_exceeded" });
    applied(await t.run(importing(null)));
  });
});

describe("album.import by an editor (FR-07.19, FR-07.20)", () => {
  test("into a share it saves to the owner's collection, and the owner's album in Trash stays there", async () => {
    const editor: Principal = { kind: "user", userId: uuidv7(), role: "user", client: "web" };
    const shared = list("Slipknot");
    const trashed = saved({ trashed: true });
    const t = setup({
      albums: [trashed],
      links: [{ albumId: trashed.id, ...iowaLink }],
      containers: [shared],
    });
    const grantId = uuidv7();
    t.grants.set(grantId, {
      id: grantId,
      containerId: shared.id,
      granteeId: editor.userId,
      invitedEmail: "editor@example.com",
      status: "accepted",
      role: "edit",
      emailStatus: "sent",
    });
    const mutation = importing(shared.id);
    const result = applied(await t.run(mutation, parsed(), editor));
    expect(result.result).toMatchObject({ albumId: mutation.args.albumId, match: "created" });
    expect(t.albums.get(mutation.args.albumId)?.ownerId).toBe(owner);
    expect(t.listsOf(mutation.args.albumId)).toEqual([shared.id]);
    expect(t.albums.get(trashed.id)?.trashed).toBe(true);
  });
});
