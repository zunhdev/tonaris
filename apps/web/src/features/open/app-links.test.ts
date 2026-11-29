import { describe, expect, test } from "bun:test";

import { appLink } from "./app-links";

describe("appLink (TS-43)", () => {
  test("an album and a track of each service", () => {
    expect(appLink("https://open.spotify.com/album/1KQ1Pf4ikoK1jBbOtOHvOv")).toBe(
      "spotify:album:1KQ1Pf4ikoK1jBbOtOHvOv",
    );
    expect(appLink("https://open.spotify.com/track/3oo3sYwFzKqVvnpQyiAkNx")).toBe(
      "spotify:track:3oo3sYwFzKqVvnpQyiAkNx",
    );
    expect(appLink("https://music.apple.com/fi/album/1440783617")).toBe(
      "music://music.apple.com/fi/album/1440783617",
    );
    expect(appLink("https://music.apple.com/us/album/1440783617?i=1440783622")).toBe(
      "music://music.apple.com/us/album/1440783617?i=1440783622",
    );
    expect(appLink("https://open.qobuz.com/album/0060253780880")).toBe(
      "qobuzapp://album/0060253780880",
    );
    expect(appLink("https://tidal.com/album/77654321")).toBe("tidal://album/77654321");
    expect(appLink("https://tidal.com/track/12345678")).toBe("tidal://track/12345678");
  });

  test("a playlist of each service with an app (TON-325)", () => {
    expect(appLink("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M")).toBe(
      "spotify:playlist:37i9dQZF1DXcBWIGoYBM5M",
    );
    expect(appLink("https://music.apple.com/us/playlist/pl.u-mJy81PGFAK4lKl")).toBe(
      "music://music.apple.com/us/playlist/pl.u-mJy81PGFAK4lKl",
    );
    expect(appLink("https://open.qobuz.com/playlist/1141084")).toBe("qobuzapp://playlist/1141084");
    expect(appLink("https://tidal.com/playlist/b90223df-7808-4c72-97e6-96915f350189")).toBe(
      "tidal://playlist/b90223df-7808-4c72-97e6-96915f350189",
    );
    expect(
      appLink("https://music.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG"),
    ).toBeUndefined();
  });

  test("an Apple link without a storefront stays without one", () => {
    expect(appLink("https://music.apple.com/album/1440783617")).toBe(
      "music://music.apple.com/album/1440783617",
    );
  });

  test("YouTube Music has no desktop app, so its links have none (TS-43)", () => {
    expect(
      appLink("https://music.youtube.com/playlist?list=OLAK5uy_nWC5iqagpZUFETQCWd8k-Fi_Ec3cWwClM"),
    ).toBeUndefined();
  });

  test("anything unreadable has no app link", () => {
    expect(appLink("https://example.com/album/1")).toBeUndefined();
    expect(appLink("https://spotify.link/AbCdEf")).toBeUndefined();
  });
});
