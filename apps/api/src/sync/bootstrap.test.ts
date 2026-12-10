// The bootstrap's response, built a page at a time (TS-24, TON-288): plain or gzipped, it is the snapshot as built
// at once, with its albums' artwork signed.

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { gunzipSync } from "node:zlib";

import { bootstrapSnapshot } from "@tonaris/db";
import { uuidv7, type Mutation } from "@tonaris/domain";

import { artworkSigner, presentBootstrap } from "../img/artwork";
import { createTestApp } from "../testing";
import { bootstrapResponse } from "./bootstrap";

let t: Awaited<ReturnType<typeof createTestApp>>;

beforeEach(async () => {
  t = await createTestApp();
});

afterEach(async () => {
  await t.drop();
});

const url = "http://localhost/v1/sync/bootstrap";
const plainRequest = () => new Request(url);
const gzipRequest = () => new Request(url, { headers: { "accept-encoding": "gzip" } });

/** A mutation without its ID, which `send` gives it. */
type Unsent = Mutation extends infer M
  ? M extends Mutation
    ? Omit<M, "mutationId">
    : never
  : never;

async function send(cookie: string, mutation: Unsent): Promise<void> {
  const response = await t.call("/v1/mutations", {
    json: { mutationId: uuidv7(), ...mutation },
    headers: { cookie },
  });
  expect(await response.json()).toMatchObject({ outcome: { status: "confirmed" } });
}

async function both(accountId: string, pageSize: number) {
  const signer = artworkSigner(t.config.authSecret);
  const plain = await bootstrapResponse(t.db, signer, accountId, plainRequest(), pageSize);
  const zipped = await bootstrapResponse(t.db, signer, accountId, gzipRequest(), pageSize);
  expect(plain.headers.get("content-encoding")).toBeNull();
  expect(zipped.headers.get("content-encoding")).toBe("gzip");
  expect(zipped.headers.get("content-type")).toStartWith("application/json");
  return {
    expected: presentBootstrap(signer, await bootstrapSnapshot(t.db, accountId)),
    plain: JSON.parse(await plain.text()) as unknown,
    zipped: JSON.parse(gunzipSync(await zipped.arrayBuffer()).toString("utf8")) as unknown,
  };
}

describe("the bootstrap's response (TS-24, TON-288)", () => {
  test("built two rows a page, plain or gzipped, it is the snapshot as built at once", async () => {
    const anna = await t.signIn("anna@example.com");
    const listId = uuidv7();
    await send(anna.cookie, {
      name: "container.create",
      args: {
        id: listId,
        kind: "list",
        parentId: null,
        name: "Bop",
      },
    });
    for (let index = 0; index < 5; index += 1) {
      const id = uuidv7();
      // oxlint-disable-next-line no-await-in-loop -- one album after another
      await send(anna.cookie, {
        name: "album.create",
        args: {
          id,
          title: `Album ${index}`,
          artistCredit: "Miles Davis",
          releaseType: "album",
          isLive: false,
          originalYear: 1959,
          recordingYearStart: null,
          recordingYearEnd: null,
        },
      });
      if (index % 2 === 0) {
        // oxlint-disable-next-line no-await-in-loop
        await send(anna.cookie, {
          name: "album.setArtwork",
          args: { id, artworkUrl: `https://covers.example/${index}.jpg` },
          base: { artworkUrl: null },
        });
      }
      if (index < 3) {
        // oxlint-disable-next-line no-await-in-loop
        await send(anna.cookie, { name: "membership.add", args: { listId, albumId: id } });
      }
    }

    const { expected, plain, zipped } = await both(anna.id, 2);
    expect(expected.albums).toHaveLength(5);
    expect(expected.albums.filter((album) => album.artworkSignature)).toHaveLength(3);
    expect(expected.memberships).toHaveLength(3);
    expect(plain).toEqual(expected);
    expect(zipped).toEqual(expected);
  });

  test("a new account's is the empty snapshot", async () => {
    const anna = await t.signIn("anna@example.com");
    const { expected, plain, zipped } = await both(anna.id, 2);
    expect(expected.albums).toEqual([]);
    expect(plain).toEqual(expected);
    expect(zipped).toEqual(expected);
  });
});
