import { describe, expect, test } from "bun:test";

import { checkLink } from "./link-check";

describe("checkLink (TS-40)", () => {
  test("a service's album, track and playlist links, and Spotify's short links, pass", () => {
    expect(checkLink("spotify", "https://open.spotify.com/album/1KQ1Pf4ikoK1jBbOtOHvOv?si=x")).toBe(
      undefined,
    );
    expect(checkLink("tidal", "https://tidal.com/browse/track/77654321")).toBe(undefined);
    expect(checkLink("spotify", "https://spotify.link/AbCdEf")).toBe(undefined);
    // An album its service has only in pieces (TON-325).
    expect(
      checkLink("tidal", "https://tidal.com/playlist/b90223df-7808-4c72-97e6-96915f350189"),
    ).toBe(undefined);
    expect(checkLink("qobuz", "  ")).toBe(undefined);
  });

  test("another service's link names both services", () => {
    expect(checkLink("spotify", "https://music.apple.com/us/album/1440828018")).toBe(
      "This is an Apple Music link. Paste a Spotify link here.",
    );
    expect(checkLink("tidal", "https://spotify.link/AbCdEf")).toBe(
      "This is a Spotify link. Paste a Tidal link here.",
    );
  });

  test("unsupported input gets capture's reason", () => {
    expect(checkLink("qobuz", "not a link")).toBe(
      "This doesn't look like a Spotify, Apple Music, Qobuz, Tidal or YouTube Music album or track link.",
    );
    expect(checkLink("spotify", "https://open.spotify.com/artist/0kbYTNQb4Pb1rPbbaF0pT4")).toBe(
      "This Spotify link doesn't name an album, track or playlist.",
    );
  });
});
