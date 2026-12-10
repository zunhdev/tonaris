// What the capture panel says of a batch (DS-48, TON-319).

import { expect, test } from "bun:test";

import type { BatchReport, SaveState } from "@/client/sync/save-states";

import { uuidv7, type Mutation, type OutcomeStatus } from "@tonaris/domain";

import { captureProgress } from "./capture-panel";

const capture = (status: OutcomeStatus | "pending"): SaveState => {
  const mutation = {
    mutationId: uuidv7(),
    name: "album.capture",
    args: {
      albumId: uuidv7(),
      link: "https://open.spotify.com/album/1KQ1Pf4ikoK1jBbOtOHvOv",
      listId: null,
    },
  } satisfies Mutation;
  return { mutation, key: mutation.mutationId, status, since: 0 };
};

const batch = (...statuses: (OutcomeStatus | "pending")[]): BatchReport => ({
  id: uuidv7(),
  since: 0,
  items: statuses.map(capture),
  kept: true,
});

test("one item that needs the person reads 'needs you', more read 'need you'", () => {
  expect(captureProgress(batch("confirmed", "needs_input", "pending"))).toBe(
    "Adding 3 · 1 done · 1 needs you",
  );
  expect(captureProgress(batch("needs_input", "conflict", "failed", "pending"))).toBe(
    "Adding 4 · 0 done · 2 need you · 1 failed",
  );
});
