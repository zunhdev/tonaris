# Proposal

## Why

Some albums exist on a service only in pieces. Szell's Beethoven symphonies with Cleveland are on Tidal as separate albums, so the creator puts them into one playlist and wants that playlist to be the album's Tidal link (29 November 2026). Today an album's link fields refuse it: "Only Tidal album and track links can be added." Linear: TON-325. Rules: FR-06.2, FR-06.3, FR-02.3; TS-40, TS-43.

## What Changes

- An album's link for a service can be a playlist link from Spotify, Apple Music, Qobuz, Tidal or YouTube Music, wherever an album's links are set: the New album form, the album's details in Editing, a paste onto an open album, and MCP's `set_link`.
- A playlist link is stored in its service's canonical form, and opens in the web page or the app, as album links do.
- Add albums still refuses a playlist link (decided 29 November 2026): a playlist can't be looked up. Its reason says to add the album by hand, and Enter manually keeps the link in its service's field.
- A YouTube Music link counts as a playlist only for a playlist someone made or YouTube Music's own (`PL…`, `RDCLAK5uy_…`); mixes, Liked Music and Watch Later stay refused.
- A service's link that names none of these says so: "This Spotify link doesn't name an album, track or playlist."

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `link-capture`: playlist links are recognised with their canonical URL, and capture refuses them.
- `service-links`: an album's link can be a playlist, set by hand or by a paste, and opens in the app.

## Impact

- `packages/domain/src/links.ts` (a `playlist` link kind), `packages/providers/src/links.ts` and `services.ts` (parsing and canonical URLs), `identify.ts` (capture's refusal), the API's capture fixtures, `apps/web/src/features/open/app-links.ts`, the link fields' placeholder and MCP's `set_link` description.
- No migration: `album_service_links.entity_id` holds `playlist:{id}` for a playlist, as it holds `track:{id}` for a track.
- Help: "Services and links Tonaris reads" (`reference/services-and-links.mdx`) says a playlist can be an album's link but can't add an album; "Add albums by pasting links", "Add an album by hand" and "Fix an album's details" mention it where they list the links that work. The picture of New album (`add-albums-new-album`) changes, as its link fields' placeholder names playlists.
