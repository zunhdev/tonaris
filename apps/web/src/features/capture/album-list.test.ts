// The album list format (FR-02.13, TS-137): album-covers' output read as it prints it, the general format's options,
// and a reason naming the album for each way a list can fail the schema or the album rules.

import { describe, expect, test } from "bun:test";

import { isAlbumListText, readAlbumList, type AlbumListRead } from "./album-list";

/** album-covers' output for an artist, trimmed to three albums, as `covers --json` prints it. */
const coversOutput = {
  provider: "tidal",
  country: "US",
  artist: { id: "37277", name: "Slipknot", url: "https://tidal.com/artist/37277/u" },
  albums: [
    {
      title: "Slipknot",
      release_date: "1999-06-29",
      category: "studio_album",
      badges: ["hires"],
      url: "https://tidal.com/album/68572473/u",
      cover: {
        url: "https://resources.tidal.com/images/c6529c39/7418/4c9b/a7cc/683eea69a3be/1280x1280.jpg",
        width: 1280,
        height: 1280,
      },
    },
    {
      title: "9.0 Live",
      release_date: "2005-11-01",
      category: "live_album",
      badges: ["lossless"],
      url: "https://tidal.com/album/1705457/u",
      cover: {
        url: "https://resources.tidal.com/images/aa/bb/cc/dd/1280x1280.jpg",
        width: null,
        height: null,
      },
    },
    {
      title: "Antennas to Hell",
      release_date: "2012-07-24",
      category: "compilation",
      badges: [],
      url: "https://tidal.com/album/16012345/u",
      cover: {
        url: "https://resources.tidal.com/images/ee/ff/00/11/1280x1280.jpg",
        width: 1280,
        height: 1280,
      },
    },
  ],
};

const read = (document: unknown): AlbumListRead => readAlbumList(JSON.stringify(document));

function reason(document: unknown): string {
  const result = typeof document === "string" ? readAlbumList(document) : read(document);
  if (result.status !== "refused") throw new Error("Expected a refusal");
  return result.reason;
}

/** album-covers' output with its albums changed. */
const withAlbums = (albums: unknown[], extra: Record<string, unknown> = {}) => ({
  ...coversOutput,
  albums,
  ...extra,
});
const [first, second] = coversOutput.albums;

describe("album-covers' output (FR-02.13)", () => {
  test("is read whole: values, canonical links, covers, and its artist and service", () => {
    const result = read(coversOutput);
    if (result.status !== "read") throw new Error(result.reason);
    expect(result.artist).toBe("Slipknot");
    expect(result.service).toBe("tidal");
    expect(result.albums).toEqual([
      {
        position: 1,
        details: {
          title: "Slipknot",
          artistCredit: "Slipknot",
          releaseType: "album",
          isLive: false,
          originalYear: 1999,
          recordingYearStart: null,
          recordingYearEnd: null,
        },
        link: "https://tidal.com/album/68572473",
        service: "tidal",
        artworkUrl: first?.cover.url,
      },
      expect.objectContaining({
        details: expect.objectContaining({
          title: "9.0 Live",
          releaseType: "album",
          isLive: true,
          originalYear: 2005,
        }),
      }),
      expect.objectContaining({
        details: expect.objectContaining({
          releaseType: "compilation",
          isLive: null,
          originalYear: 2012,
        }),
      }),
    ]);
  });

  test("text starting as an object is an album list; links aren't", () => {
    expect(isAlbumListText(`  \n${JSON.stringify(coversOutput)}`)).toBe(true);
    expect(isAlbumListText("https://tidal.com/album/1705457")).toBe(false);
  });
});

describe("the general format's options (FR-02.13)", () => {
  test("albums of several artists, from several services, with no category, cover or provider", () => {
    const result = read({
      albums: [
        {
          title: "OK Computer",
          artist: { name: "Radiohead" },
          release_date: "1997",
          url: "https://open.spotify.com/album/6dVIqQ8qmQ5GBnJ9shOYGE",
        },
        {
          title: "Homogenic",
          artist: { name: "Björk" },
          release_date: "1997-09",
          url: "https://music.apple.com/us/album/homogenic/1564531421",
          cover: null,
        },
      ],
    });
    if (result.status !== "read") throw new Error(result.reason);
    expect(result.artist).toBeNull();
    expect(result.service).toBeNull();
    expect(
      result.albums.map((album) => [
        album.details.artistCredit,
        album.details.originalYear,
        album.details.releaseType,
        album.artworkUrl,
      ]),
    ).toEqual([
      ["Radiohead", 1997, null, null],
      ["Björk", 1997, null, null],
    ]);
  });

  test("an album's own artist wins over the list's", () => {
    const result = read(withAlbums([{ ...first, artist: { name: "Stone Sour" } }]));
    if (result.status !== "read") throw new Error(result.reason);
    expect(result.albums[0]?.details.artistCredit).toBe("Stone Sour");
  });
});

describe("a list that doesn't fit is refused whole, naming the problem (FR-02.13)", () => {
  test("text that isn't JSON, or isn't an object with albums", () => {
    expect(reason('{"albums": [')).toBe(
      "This isn't valid JSON. Check that the whole list was copied.",
    );
    expect(reason("[]")).toBe('An album list is a JSON object with an "albums" list.');
    expect(reason({ provider: "tidal" })).toBe('This has no "albums" list.');
    expect(reason({ albums: [] })).toBe("This album list has no albums.");
    expect(reason({ albums: "Iowa" })).toBe('"albums" should be a list of albums.');
  });

  test("album-covers' output for one album, which has no artist", () => {
    expect(reason({ provider: "tidal", country: "US", album: first })).toContain(
      'This holds one "album", without its artist.',
    );
  });

  test("albums missing what the format requires, or with the wrong types", () => {
    const { title: _, ...untitled } = first ?? {};
    expect(reason(withAlbums([untitled]))).toBe('Album 1 has no "title".');
    expect(reason(withAlbums([second, { ...first, release_date: 1999 }]))).toBe(
      "Album 2 ('Slipknot')'s \"release_date\" should be text.",
    );
    expect(reason(withAlbums([{ ...first, category: "bootleg" }]))).toBe(
      "Album 1 ('Slipknot')'s \"category\" should be one of studio_album, live_album, ep, single, compilation.",
    );
    expect(reason(withAlbums([first], { provider: "deezer" }))).toBe(
      '"provider" should be one of spotify, apple-music, qobuz, tidal, youtube-music.',
    );
  });

  test("values Tonaris can't save: a blank title, no artist, a bad date, a long title", () => {
    expect(reason(withAlbums([{ ...first, title: "  " }]))).toBe("Album 1 has no title.");
    expect(reason({ albums: [{ ...first }] })).toBe(
      "Album 1 ('Slipknot') has no artist. Give the list an \"artist\", or the album its own.",
    );
    expect(reason(withAlbums([{ ...first, release_date: "1999/06/29" }]))).toBe(
      "Album 1 ('Slipknot')'s release_date \"1999/06/29\" isn't a date like 2001, 2001-08 or 2001-08-28.",
    );
    expect(reason(withAlbums([{ ...first, release_date: "0000" }]))).toContain("isn't a date");
    expect(reason(withAlbums([{ ...first, title: "x".repeat(1001) }]))).toContain(
      "at most 1,000 characters",
    );
  });

  test("links that aren't albums' full links on the services, or the provider's, or repeat", () => {
    expect(reason(withAlbums([{ ...first, url: "https://spotify.link/abcdef" }]))).toBe(
      "Album 1 ('Slipknot')'s url is a short link. Give the album's full link.",
    );
    expect(reason(withAlbums([{ ...first, url: "https://tidal.com/track/1705458" }]))).toBe(
      "Album 1 ('Slipknot')'s url isn't an album link.",
    );
    expect(reason(withAlbums([{ ...first, url: "https://example.com/slipknot" }]))).toBe(
      "Album 1 ('Slipknot')'s url isn't a Spotify, Apple Music, Qobuz, Tidal or YouTube Music album link.",
    );
    expect(
      reason(
        withAlbums([{ ...first, url: "https://open.spotify.com/album/6dVIqQ8qmQ5GBnJ9shOYGE" }]),
      ),
    ).toBe("Album 1 ('Slipknot')'s url is a Spotify link, but the list's provider is Tidal.");
    expect(
      reason(withAlbums([first, second, { ...second, url: "https://tidal.com/album/68572473" }])),
    ).toBe("Albums 1 and 3 have the same url.");
  });

  test("a cover that isn't an https link, and more albums than one import holds", () => {
    expect(reason(withAlbums([{ ...first, cover: { url: "http://example.com/c.jpg" } }]))).toBe(
      "Album 1 ('Slipknot')'s cover url isn't an https link.",
    );
    const many = Array.from({ length: 201 }, (_, index) => ({
      ...first,
      url: `https://tidal.com/album/${index + 1}`,
    }));
    expect(reason(withAlbums(many))).toBe(
      "An import holds at most 200 albums, and this list has 201. Split it, and import each part.",
    );
  });
});
