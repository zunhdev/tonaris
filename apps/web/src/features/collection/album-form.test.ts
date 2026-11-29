// The manual entry form's rules (DS-47, FR-02.4, FR-02.6, AC-08).

import { describe, expect, test } from "bun:test";

import { maxAlbumTextLength, uuidv7 } from "@tonaris/domain";

import {
  albumOfForm,
  emptyForm,
  formFieldNames,
  formOf,
  formProblems,
  isFormDirty,
  linksOfForm,
  type AlbumForm,
} from "./album-form";

const form = (values: Partial<AlbumForm> = {}): AlbumForm => ({
  ...emptyForm(null),
  title: "Nightfall",
  artistCredit: "Candlemass",
  originalYear: "1987",
  ...values,
});

describe("required information (FR-02.6)", () => {
  test("a title alone reports the artist and the year missing, and makes no album", () => {
    const titleOnly = { ...emptyForm(null), title: "Nightfall" };
    expect(formProblems(titleOnly)).toEqual({
      artistCredit: "Give the album an artist.",
      originalYear: "Give the album its recording year or its release year.",
    });
    expect(albumOfForm(titleOnly)).toBeUndefined();
  });

  test("an album needs its recording year or its release year, not both, live or not (TON-326)", () => {
    for (const isLive of [true, false]) {
      expect(formProblems(form({ isLive, originalYear: "" }))).toEqual({
        originalYear: "Give the album its recording year or its release year.",
      });
      expect(formProblems(form({ isLive, originalYear: "", recording: "1978–1982" }))).toEqual({});
      expect(formProblems(form({ isLive }))).toEqual({});
    }
  });

  test("years are digits, a range runs forwards, and a range is for recordings only", () => {
    expect(formProblems(form({ originalYear: "nineteen" }))).toEqual({
      originalYear: "Enter the year as four digits, such as 1986.",
    });
    expect(formProblems(form({ originalYear: "1978–1982" })).originalYear).toBeDefined();
    expect(formProblems(form({ isLive: true, recording: "1982–1978" }))).toEqual({
      recording: "The recording period ends before it starts.",
    });
  });
});

describe("the domain's last word (X-05)", () => {
  const tooLong = "x".repeat(maxAlbumTextLength + 1);
  const said = `Titles and artist credits can be at most ${maxAlbumTextLength.toLocaleString("en")} characters.`;

  test("a title over the limit is refused at its field, and makes no album", () => {
    expect(formProblems(form({ title: tooLong }))).toEqual({ title: said });
    expect(albumOfForm(form({ title: tooLong }))).toBeUndefined();
  });

  test("an artist over the limit is refused at its field, and both at once at each", () => {
    expect(formProblems(form({ artistCredit: tooLong }))).toEqual({ artistCredit: said });
    expect(formProblems(form({ title: tooLong, artistCredit: tooLong }))).toEqual({
      title: said,
      artistCredit: said,
    });
  });

  test("at the limit, it's an album", () => {
    expect(albumOfForm(form({ title: "x".repeat(maxAlbumTextLength) }))).toBeDefined();
  });
});

describe("the release type (TON-161)", () => {
  test("starts at Album, and Unknown stays a choice", () => {
    expect(emptyForm(null).releaseType).toBe("album");
    expect(albumOfForm(form())?.releaseType).toBe("album");
    expect(albumOfForm(form({ releaseType: null }))?.releaseType).toBeNull();
  });
});

describe("the album it makes", () => {
  test("is trimmed, keeps what was left empty empty, and reads recording years live or not", () => {
    expect(albumOfForm(form({ title: "  Nightfall " }))).toMatchObject({
      title: "Nightfall",
      artistCredit: "Candlemass",
      releaseType: "album",
      isLive: false,
      originalYear: 1987,
      recordingYearStart: null,
      recordingYearEnd: null,
      artworkUrl: null,
    });
    expect(albumOfForm(form({ recording: "1986" }))).toMatchObject({
      isLive: false,
      recordingYearStart: 1986,
      recordingYearEnd: 1986,
    });
    expect(
      albumOfForm(
        form({ isLive: true, originalYear: "", recording: "1978–1982", releaseType: "album" }),
      ),
    ).toMatchObject({
      isLive: true,
      originalYear: null,
      recordingYearStart: 1978,
      recordingYearEnd: 1982,
      artworkUrl: null,
    });
  });

  test("a failed album opens again as it was entered, and a touched form is dirty", () => {
    const album = {
      id: uuidv7(),
      title: "Live Evil",
      artistCredit: "Black Sabbath",
      releaseType: null,
      isLive: true,
      originalYear: 1982,
      recordingYearStart: 1982,
      recordingYearEnd: 1982,
      artworkUrl: null,
    };
    expect(formOf(album, "list")).toEqual({
      title: "Live Evil",
      artistCredit: "Black Sabbath",
      releaseType: null,
      isLive: true,
      originalYear: "1982",
      recording: "1982",
      artworkUrl: "",
      links: { spotify: "", "apple-music": "", qobuz: "", tidal: "", "youtube-music": "" },
      fieldValues: [],
      listId: "list",
    });
    expect(isFormDirty(emptyForm("list"))).toBe(false);
    expect(isFormDirty({ ...emptyForm("list"), releaseType: null })).toBe(true);
    expect(isFormDirty({ ...emptyForm("list"), title: "N" })).toBe(true);
    const linked = emptyForm(null);
    expect(
      isFormDirty({ ...linked, links: { ...linked.links, tidal: "https://tidal.com/album/1" } }),
    ).toBe(true);
  });
});

describe("links (FR-06.3, TS-40)", () => {
  test("every service has an empty field to start, named after the service", () => {
    expect(emptyForm(null).links).toEqual({
      spotify: "",
      "apple-music": "",
      qobuz: "",
      tidal: "",
      "youtube-music": "",
    });
    expect(formFieldNames["apple-music"]).toBe("Apple Music link");
    expect(formFieldNames.originalYear).toBe("Original release year");
  });

  const valid = {
    ...emptyForm(null),
    title: "Bleach",
    artistCredit: "Nirvana",
    originalYear: "1989",
  };

  test("each service's link is optional, checked as the server reads it, and saved as typed", () => {
    expect(formProblems(valid)).toEqual({});
    const typed = {
      ...valid,
      links: {
        ...valid.links,
        spotify: " https://open.spotify.com/album/1KQ1Pf4ikoK1jBbOtOHvOv?si=x ",
        tidal: "https://tidal.com/album/77654321",
      },
    };
    expect(formProblems(typed)).toEqual({});
    const albumId = uuidv7();
    expect(linksOfForm(typed, albumId)).toEqual([
      {
        albumId,
        service: "spotify",
        url: "https://open.spotify.com/album/1KQ1Pf4ikoK1jBbOtOHvOv?si=x",
      },
      { albumId, service: "tidal", url: "https://tidal.com/album/77654321" },
    ]);
  });

  test("another service's link, or unsupported input, is a problem at its field", () => {
    const typed = {
      ...valid,
      links: {
        ...valid.links,
        spotify: "https://music.apple.com/us/album/1440828018",
        qobuz: "not a link",
      },
    };
    expect(formProblems(typed)).toEqual({
      spotify: "This is an Apple Music link. Paste a Spotify link here.",
      qobuz:
        "This doesn't look like a Spotify, Apple Music, Qobuz, Tidal or YouTube Music album or track link.",
    });
    expect(albumOfForm(typed)).toBeUndefined();
  });
});

describe("artwork (FR-03.4)", () => {
  const valid = {
    ...emptyForm(null),
    title: "Bleach",
    artistCredit: "Nirvana",
    originalYear: "1989",
  };

  test("an https link is the album's artwork; empty is none", () => {
    expect(
      albumOfForm({ ...valid, artworkUrl: " https://images.example/bleach.jpg " })?.artworkUrl,
    ).toBe("https://images.example/bleach.jpg");
    expect(albumOfForm(valid)?.artworkUrl).toBeNull();
  });

  test("anything else is a problem at its field", () => {
    expect(formProblems({ ...valid, artworkUrl: "http://images.example/bleach.jpg" })).toEqual({
      artworkUrl: "Give the artwork as an https link, such as https://example.com/cover.jpg.",
    });
  });
});
