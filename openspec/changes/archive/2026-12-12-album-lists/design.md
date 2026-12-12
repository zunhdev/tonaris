# Design

## Context

Capture (FR-02, TS-44) turns a link into an album by asking the link's service and MusicBrainz, under a claim and an hourly limit of 100. A reused album is found by its MusicBrainz release group or a link. The client sends captures in their own outbox lane, one request each, and shows a placeholder row per capture.

## Decisions

### 1. The format is defined in one place

The Zod schema in `apps/web/src/features/capture/album-list.ts` is the format; Help's `add-albums/import-an-album-list` describes it field by field and changes with it. album-covers' output works unchanged. Its one-album output has no artist name, so it is refused with a reason that says what to run instead.

### 2. Checked whole, in the client

The list is checked before anything is offered, and the first problem refuses all of it. A half-imported list would leave the person to work out which albums are missing. The checks are the server's (FR-02.6, FR-03.4, TS-40), so a list that passes is saved; the server checks again.

### 3. One mutation per album, one request for the list

`album.import` carries one album, so its result, retry and failure are per album, like a capture's. All of a list's mutations go in one request in the main lane: up to 200 albums in one call, inside the 30 requests a second. A retry resends a mutation unchanged; its `albumId` makes it idempotent.

### 4. The link decides reuse

An album with the same link is the same album: it joins the list, comes back from Trash, and `planGaps` fills its null values, as `user`. Nothing else matches: the list has no release group, and a title match would merge editions the person chose to keep apart. The lookup runs under the owner's lock (`store.findLinkedAlbum`), so two imports of one link can't make two albums.

### 5. No provider, no limit

The API reads the link locally (`prepareImportLink`) and refuses short links and anything but an album link, which would need a provider to resolve. With no provider asked, the import isn't claimed and isn't counted as a capture. The album and batch limits apply.

### 6. No covers in the checklist

The image proxy shows only URLs the server signed (TS-103), so the checklist lists titles, years and types. Covers show once the albums are saved.
