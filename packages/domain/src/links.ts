// The streaming services Tonaris links to, and when two links are the same (FR-06.2, FR-06.4, TS-40).
// Parsing pasted links is `@tonaris/providers`' job; this is the vocabulary every layer shares.

/** The services capture accepts and albums link to (FR-02.1, FR-06.2). */
export const streamingServices = [
  "spotify",
  "apple-music",
  "qobuz",
  "tidal",
  "youtube-music",
] as const;
export type StreamingService = (typeof streamingServices)[number];

/** Each service's name, as people read it: in reasons, and in "Open in…" (DS-25). */
export const serviceNames: Record<StreamingService, string> = {
  spotify: "Spotify",
  "apple-music": "Apple Music",
  qobuz: "Qobuz",
  tidal: "Tidal",
  "youtube-music": "YouTube Music",
};

/**
 * Every streaming service, as a sentence names them: "Spotify, Apple Music, Qobuz, Tidal or YouTube Music". Copy that
 * lists the services says it through here, so a new service reaches every sentence (DRIFT-086).
 */
export function servicesSentence(joiner: "or" | "and"): string {
  const names = streamingServices.map((service) => serviceNames[service]);
  return `${names.slice(0, -1).join(", ")} ${joiner} ${names.at(-1) ?? ""}`;
}

/**
 * What a link names. A track link stands for the album it belongs to (FR-02.3). A playlist can be an album's link, for
 * an album its service has only in pieces, but capture can't look one up (TON-325).
 */
export const linkKinds = ["album", "track", "playlist"] as const;
export type LinkKind = (typeof linkKinds)[number];

/** A link as identity: the service, what it names, and that thing's id there. */
export type LinkRef = { service: StreamingService; kind: LinkKind; id: string };

/**
 * Whether two links are the same link (FR-06.4, TS-40): the same service, kind and id, whatever their form,
 * storefront or parameters. Such variants never conflict.
 */
export function sameLink(a: LinkRef, b: LinkRef): boolean {
  return a.service === b.service && a.kind === b.kind && a.id === b.id;
}

/**
 * What `album_service_links.entity_id` holds for a link (TS-11, TS-41 step 1): the album's id when the link names
 * one (album links, Apple Music links to a song in an album, and YouTube Music tracks in an album), else `track:{id}`
 * or `playlist:{id}`. Ids of different kinds never collide that way, and a link is found again whatever form it was
 * pasted in.
 */
export function linkEntityId(link: { kind: LinkKind; id: string; albumId?: string }): string {
  return link.albumId ?? (link.kind === "album" ? link.id : `${link.kind}:${link.id}`);
}
