// Album lists to import (FR-02.13, DS-48, TS-137): a JSON document listing albums with their values and links, as
// album-covers prints it (https://github.com/zunhdev/album-covers) or as anyone writes it by hand or with an agent.
// Help documents the format (`add-albums/import-an-album-list`); this module is its definition. A document is
// checked whole before anything is offered: its shape against the schema, then each album as Tonaris would save it,
// and any problem refuses the whole list with a reason that names the album. Fields the format doesn't name are
// ignored, so album-covers' `country`, `badges` and the like pass.

import { z } from "zod";

import {
  exceedsLength,
  isArtworkUrl,
  maxAlbumTextLength,
  maxBatchItems,
  serviceNames,
  servicesSentence,
  streamingServices,
  type AlbumFields,
  type StreamingService,
} from "@tonaris/domain";
import { parseLink } from "@tonaris/providers/links";

const categoryNames = ["studio_album", "live_album", "ep", "single", "compilation"] as const;
type AlbumCategory = (typeof categoryNames)[number];

/** What each album's `category` says, and the release type and Live it gives (TS-45's product categories). */
export const albumCategories = {
  studio_album: { releaseType: "album", isLive: false },
  live_album: { releaseType: "album", isLive: true },
  ep: { releaseType: "ep", isLive: null },
  single: { releaseType: "single", isLive: null },
  compilation: { releaseType: "compilation", isLive: null },
} as const satisfies Record<AlbumCategory, Pick<AlbumFields, "releaseType" | "isLive">>;

const artistSchema = z.object({ name: z.string() });

/** One album of the list. */
const albumSchema = z.object({
  title: z.string(),
  /** Its own artist, for a list of several artists' albums; else the list's. */
  artist: artistSchema.optional(),
  /** `YYYY`, `YYYY-MM` or `YYYY-MM-DD`: the year is what Tonaris keeps, as the original year. */
  release_date: z.string(),
  category: z.enum(categoryNames).optional(),
  /** The album's link on a streaming service. */
  url: z.string(),
  cover: z.object({ url: z.string() }).nullable().optional(),
});

/** The document: the albums, the artist they are by, and the service their links are on. */
export const albumListSchema = z.object({
  provider: z.enum(streamingServices).optional(),
  artist: artistSchema.optional(),
  albums: z.array(albumSchema),
});

/** An album ready to import: its values, its canonical link (TS-40) and its artwork. */
export type ImportAlbum = {
  /** Its place in the list, from 1, as reasons name it. */
  position: number;
  details: AlbumFields;
  link: string;
  service: StreamingService;
  artworkUrl: string | null;
};

export type AlbumListRead =
  | {
      status: "read";
      /** The artist when every album is theirs, else null. */
      artist: string | null;
      /** The service when every link is its, else null. */
      service: StreamingService | null;
      albums: ImportAlbum[];
    }
  | { status: "refused"; reason: string };

/** Whether pasted text is meant as an album list rather than links: it starts as a JSON object does. */
export const isAlbumListText = (text: string) => text.trimStart().startsWith("{");

const refused = (reason: string): AlbumListRead => ({ status: "refused", reason });

const datePattern = /^(\d{4})(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/;
const most = maxAlbumTextLength.toLocaleString("en");

/** "Album 3", or "Album 3 ('Iowa')" when it has a title. */
function albumNamed(position: number, title?: unknown): string {
  return typeof title === "string" && title.trim() !== ""
    ? `Album ${position} ('${title.trim()}')`
    : `Album ${position}`;
}

/** The document's value at `path`, if there is one. */
function valueAt(document: unknown, path: readonly PropertyKey[]): unknown {
  let value = document;
  for (const key of path) {
    if (typeof value !== "object" || value === null) return undefined;
    value = Reflect.get(value, key);
  }
  return value;
}

/** Why the document's shape is wrong, in words: the first problem the schema found. */
function shapeReason(issue: z.core.$ZodIssue, document: unknown): string {
  const [first, index, field] = issue.path;
  if (issue.path.length === 0) return 'An album list is a JSON object with an "albums" list.';
  if (first === "provider") {
    return `"provider" should be one of ${streamingServices.join(", ")}.`;
  }
  if (first === "artist")
    return 'The list\'s "artist" should be an object with a "name", such as {"name": "Slipknot"}.';
  if (first !== "albums") return 'An album list is a JSON object with an "albums" list.';
  if (index === undefined) {
    return valueAt(document, ["albums"]) === undefined
      ? 'This has no "albums" list.'
      : '"albums" should be a list of albums.';
  }
  const position = Number(index) + 1;
  const named = albumNamed(position, valueAt(document, ["albums", index, "title"]));
  if (field === undefined)
    return `${named} should be an object with a title, release_date and url.`;
  const missing = valueAt(document, ["albums", index, field]) === undefined;
  switch (field) {
    case "title":
    case "release_date":
    case "url":
      return missing ? `${named} has no "${field}".` : `${named}'s "${field}" should be text.`;
    case "category":
      return `${named}'s "category" should be one of ${categoryNames.join(", ")}.`;
    case "artist":
      return `${named}'s "artist" should be an object with a "name".`;
    case "cover":
      return `${named}'s "cover" should be an object with a "url".`;
    default:
      return `${named} doesn't fit the format.`;
  }
}

/**
 * Reads pasted text as an album list (FR-02.13): the albums ready to import, or why none can be. Nothing is offered
 * unless every album fits.
 */
export function readAlbumList(text: string): AlbumListRead {
  let document: unknown;
  try {
    document = JSON.parse(text);
  } catch {
    return refused("This isn't valid JSON. Check that the whole list was copied.");
  }
  if (
    typeof document === "object" &&
    document !== null &&
    "album" in document &&
    !("albums" in document)
  ) {
    return refused(
      'This holds one "album", without its artist. Import takes an "albums" list: run album-covers with an artist\'s link, or put the album in an "albums" list with its artist.',
    );
  }
  const shaped = albumListSchema.safeParse(document);
  if (!shaped.success) {
    const [issue] = shaped.error.issues;
    return refused(
      issue ? shapeReason(issue, document) : "This doesn't fit the album list format.",
    );
  }
  const { provider, artist: listArtist, albums } = shaped.data;
  if (albums.length === 0) return refused("This album list has no albums.");
  if (albums.length > maxBatchItems) {
    return refused(
      `An import holds at most ${maxBatchItems} albums, and this list has ${albums.length}. Split it, and import each part.`,
    );
  }

  const read: ImportAlbum[] = [];
  const positionOf = new Map<string, number>();
  for (const [index, album] of albums.entries()) {
    const position = index + 1;
    const named = albumNamed(position, album.title);
    const title = album.title.trim();
    if (title === "") return refused(`${named} has no title.`);
    const artist = (album.artist?.name ?? listArtist?.name ?? "").trim();
    if (artist === "") {
      return refused(`${named} has no artist. Give the list an "artist", or the album its own.`);
    }
    if (exceedsLength(title, maxAlbumTextLength) || exceedsLength(artist, maxAlbumTextLength)) {
      return refused(`${named}: titles and artists can be at most ${most} characters.`);
    }
    const date = datePattern.exec(album.release_date.trim());
    const year = date ? Number(date[1]) : 0;
    if (year < 1) {
      return refused(
        `${named}'s release_date "${album.release_date}" isn't a date like 2001, 2001-08 or 2001-08-28.`,
      );
    }
    const parsed = parseLink(album.url);
    if (parsed.status === "short") {
      return refused(`${named}'s url is a short link. Give the album's full link.`);
    }
    if (parsed.status === "failed") {
      return refused(`${named}'s url isn't a ${servicesSentence("or")} album link.`);
    }
    const { link } = parsed;
    if (link.kind !== "album") return refused(`${named}'s url isn't an album link.`);
    if (provider !== undefined && link.service !== provider) {
      return refused(
        `${named}'s url is a ${serviceNames[link.service]} link, but the list's provider is ${serviceNames[provider]}.`,
      );
    }
    const before = positionOf.get(link.url);
    if (before !== undefined) {
      return refused(`Albums ${before} and ${position} have the same url.`);
    }
    positionOf.set(link.url, position);
    const cover = album.cover?.url.trim() ?? "";
    if (cover !== "" && !isArtworkUrl(cover)) {
      return refused(`${named}'s cover url isn't an https link.`);
    }
    const kind = album.category === undefined ? undefined : albumCategories[album.category];
    read.push({
      position,
      details: {
        title,
        artistCredit: artist,
        releaseType: kind?.releaseType ?? null,
        isLive: kind?.isLive ?? null,
        originalYear: year,
        recordingYearStart: null,
        recordingYearEnd: null,
      },
      link: link.url,
      service: link.service,
      artworkUrl: cover === "" ? null : cover,
    });
  }
  const artists = new Set(read.map((album) => album.details.artistCredit));
  const services = new Set(read.map((album) => album.service));
  return {
    status: "read",
    artist: artists.size === 1 ? ([...artists][0] ?? null) : null,
    service: services.size === 1 ? ([...services][0] ?? null) : null,
    albums: read,
  };
}
