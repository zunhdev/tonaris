# Proposal

Linear: TON-336 (Feature). Implements FR-02.13 and AC-54. Tech: TS-137. Done when album-covers' output for an artist, pasted onto a list, opens a checklist of its albums, and the chosen ones are saved into the list with the output's values and links, without asking MusicBrainz.

## Why

The creator's [album-covers](https://github.com/zunhdev/album-covers) prints an artist's Tidal or Spotify albums as JSON, with each album's title, date, type, link and cover: everything an album in Tonaris needs. Adding them today means pasting each link, waiting for MusicBrainz, and fixing what it got wrong. Other people can write the same list by hand or with an AI agent, if Tonaris documents the format.

## What Changes

- **An album list format,** documented in Help: album-covers' `--json` output, plus an optional artist per album, any of the five services' album links, and optional type and cover. Other fields are ignored.
- **Add albums reads an album list:** pasted into Links, or straight onto a list, which opens Add albums with it. The whole list is checked first, and the first problem refuses it, naming the album. A list that fits becomes a checklist, every album ticked; albums already in the list are marked.
- **A new mutation, `album.import`,** saves one album from its values and link, as the user's own. It asks no provider and doesn't count toward the hourly capture limit. An album the owner already has with the same link, in Trash or not, is reused, keeping its values and getting only those it lacks.

## Capabilities

### New Capabilities

- `album-import`: album lists, their checklist and `album.import`.

### Modified Capabilities

None.

## Impact

- **`packages/domain`:** `album-import.ts` (new), `planGaps` in enrichment, capture's `reuse` with values to fill, `findLinkedAlbum` in the store, and `album.import` in the mutations.
- **`packages/db`:** `findLinkedAlbum` in the store.
- **`apps/api`:** `prepareImportLink`, the runner's case for `album.import`, and the OpenAPI document (a new request member, additive).
- **`apps/web`:** `album-list.ts` and `import-checklist.tsx` (new), the capture dialog and paste, `client.imports`, the placeholder rows, the save-state words and resubmit.
- **Help pages:** `add-albums/import-an-album-list` (new, with the format), `add-albums/paste-links` and `help/questions` point to it; the other Add albums pages move down one. The Add albums dialog's description changes, so the picture `add-albums-dialog` is taken again; `add-albums-album-list` is new.
- **Docs:** FR-02.13, AC-54, DS-48 and TS-137.
