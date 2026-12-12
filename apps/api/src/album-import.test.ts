// `album.import` through the API (FR-02.13, TS-137): a batch of imported albums saved with the person's values, with
// no provider asked and no capture counted; links read locally, so a short link or a track link is refused.

import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { mutations } from "@tonaris/db";
import { provenanceOf } from "@tonaris/db/testing";
import {
  batchResultSchema,
  bootstrapSchema,
  captureResultSchema,
  mutationResultSchema,
  uuidv7,
  type AlbumFields,
  type Batch,
  type Bootstrap,
  type Mutation,
  type MutationResult,
} from "@tonaris/domain";

import type { CaptureDeps } from "./capture";
import { createTestApp } from "./testing";

/** Capture's providers, which an import must never reach. */
const providers: CaptureDeps = {
  identify: () => Promise.reject(new Error("An import asked the identification chain")),
  describe: () => Promise.reject(new Error("An import asked MusicBrainz")),
};

let t: Awaited<ReturnType<typeof createTestApp>>;
let cookie: string;
let accountId: string;

beforeEach(async () => {
  t = await createTestApp({ capture: providers });
  ({ id: accountId, cookie } = await t.signIn("anna@example.com"));
});

afterEach(async () => {
  await t.drop();
});

const values = (title: string, originalYear: number): AlbumFields => ({
  title,
  artistCredit: "Slipknot",
  releaseType: "album",
  isLive: false,
  originalYear,
  recordingYearStart: null,
  recordingYearEnd: null,
});

const importing = (
  link: string,
  details: AlbumFields,
  listId: string | null = null,
): Extract<Mutation, { name: "album.import" }> => ({
  mutationId: uuidv7(),
  name: "album.import",
  args: {
    albumId: uuidv7(),
    link,
    listId,
    details,
    artworkUrl: "https://resources.tidal.com/images/c6/52/9c/39/1280x1280.jpg",
  },
});

async function send(mutation: Mutation): Promise<MutationResult> {
  const response = await t.call("/v1/mutations", { json: mutation, headers: { cookie } });
  expect(response.status).toBe(200);
  return mutationResultSchema.parse(await response.json());
}

async function bootstrap(): Promise<Bootstrap> {
  const response = await t.call("/v1/sync/bootstrap", { headers: { cookie } });
  return bootstrapSchema.parse(await response.json());
}

async function newList(name: string): Promise<string> {
  const id = uuidv7();
  const { outcome } = await send({
    mutationId: uuidv7(),
    name: "container.create",
    args: { id, kind: "list", parentId: null, name },
  });
  expect(outcome.status).toBe("confirmed");
  return id;
}

describe("album.import (FR-02.13)", () => {
  test("a batch saves each album with the person's values, its link and artwork, into the list, asking no provider", async () => {
    const listId = await newList("Slipknot");
    const imports = [
      importing("https://tidal.com/album/68572473/u", values("Slipknot", 1999), listId),
      importing("https://tidal.com/album/1705457", values("Iowa", 2001), listId),
    ];
    const batch: Batch = { batchId: uuidv7(), items: imports };
    const response = await t.call("/v1/batches", { json: batch, headers: { cookie } });
    const { items } = batchResultSchema.parse(await response.json());
    expect(items.map((item) => item.outcome.status)).toEqual(["confirmed", "confirmed"]);

    const snapshot = await bootstrap();
    expect(snapshot.albums.map((album) => album.title).toSorted()).toEqual(["Iowa", "Slipknot"]);
    expect(snapshot.links.map((link) => link.url).toSorted()).toEqual([
      "https://tidal.com/album/1705457",
      "https://tidal.com/album/68572473",
    ]);
    expect(snapshot.memberships.every((entry) => entry.listId === listId)).toBe(true);
    const [first] = imports;
    if (!first) throw new Error("Expected an import");
    const saved = snapshot.albums.find((album) => album.id === first.args.albumId);
    expect(saved?.artworkUrl).toBe(first.args.artworkUrl);
    const sources = await provenanceOf(t.db, first.args.albumId);
    expect(new Set(sources.map((entry) => entry.source))).toEqual(new Set(["user"]));
  });

  test("importing the same link again reuses the album, already in the list", async () => {
    const listId = await newList("Slipknot");
    const first = await send(
      importing("https://tidal.com/album/1705457", values("Iowa", 2001), listId),
    );
    expect(first.outcome.status).toBe("confirmed");
    const again = await send(
      importing("https://tidal.com/album/1705457/u", values("Iowa", 2001), listId),
    );
    if (again.outcome.status !== "confirmed") throw new Error("Expected confirmed");
    expect(captureResultSchema.parse(again.outcome.result)).toMatchObject({
      match: "reused",
      alreadyInList: true,
    });
    expect((await bootstrap()).albums).toHaveLength(1);
  });

  test("the capture limit doesn't apply, and imports aren't counted as captures (TS-18)", async () => {
    const receivedAt = new Date(Date.now() - 10 * 60_000);
    await t.db.insert(mutations).values(
      Array.from({ length: 100 }, () => ({
        id: uuidv7(),
        accountId,
        principal: "user:web",
        name: "album.capture",
        status: "confirmed",
        result: null,
        receivedAt,
      })),
    );
    const { outcome } = await send(
      importing("https://tidal.com/album/1705457", values("Iowa", 2001)),
    );
    expect(outcome.status).toBe("confirmed");
  });

  test("a short link, a track link and text that isn't a link are refused with their reasons, saving nothing", async () => {
    const short = await send(importing("https://spotify.link/abcdef", values("Iowa", 2001)));
    expect(short.outcome).toMatchObject({
      status: "failed",
      code: "unsupported_link",
      problem: { detail: "Import takes an album's full link, not a short link." },
    });
    const track = await send(importing("https://tidal.com/track/1705458", values("Iowa", 2001)));
    expect(track.outcome).toMatchObject({
      status: "failed",
      code: "unsupported_link",
      problem: { detail: "Import takes album links, not track or playlist links." },
    });
    const text = await send(importing("Iowa by Slipknot", values("Iowa", 2001)));
    expect(text.outcome).toMatchObject({ status: "failed", code: "unsupported_link" });
    expect((await bootstrap()).albums).toEqual([]);
  });

  test("values without a year are refused (FR-02.6)", async () => {
    const { outcome } = await send(
      importing("https://tidal.com/album/1705457", { ...values("Iowa", 2001), originalYear: null }),
    );
    expect(outcome).toMatchObject({ status: "failed", code: "required_missing" });
  });
});
