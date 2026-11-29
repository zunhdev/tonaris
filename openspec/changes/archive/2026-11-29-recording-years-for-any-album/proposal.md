# Proposal

## Why

Classical and jazz albums are often recorded long before they come out: Klemperer's Beethoven symphonies were recorded 1956–1960 and sit on Tidal as a much newer box; Coltrane's *Both Directions at Once* was recorded in 1963 and released in 2018. Today only a live album can have a recording year, so the creator marked five studio recordings as Live to show "rec. 1956–1960", which gives them a false Live label (29 November 2026). Linear: TON-326. Rules: FR-02.4, FR-02.6, FR-02.8, FR-05.5, AC-14.

## What Changes

- Any album can have a recording year or range: in the New album form, the album's details, a row's year and MCP's `add_albums` and `update_album`.
- An album needs its original release year or a recording year, whether or not it is live.
- An album sorts by its recording year when it has one, else by its original release year; the year shows with "rec." whenever it is the recording year.
- Live only says the album was recorded at a concert. Switching it on or off keeps the recording years.
- Unchanged: MusicBrainz fills recording years only for live albums (TS-46), so saved albums don't move; the fallback marker stays for a live album with no recording year; grouping and the Live label still follow Live.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `album-records`: the applicable year is the original year or a recording year for any album; recording years don't depend on Live.
- `views-and-ordering`: the chronological year and the "rec." display follow the recording year whenever an album has one.

## Impact

- `packages/domain/src/albums.ts` (`albumProblem`), `order.ts` (`sortYear`, `chronology`); `packages/db/src/schema/collection.ts`'s `albums_year_check`, with a migration; the album form, New album and the album panel in `apps/web/src/features/collection`; MCP's field descriptions in `apps/api/src/mcp`; the export README.
- No API shape changes: the fields exist; only what they accept for a non-live album widens.
- Help: "Where album details come from" (which year an album shows), "Add an album by hand" (the recording field shows for every album), "Fix an album's details", "Covers or rows" (what the year means) and "The album panel" (Properties). Pictures: New album (`add-albums-new-album`) and the album panel in Editing (`add-albums-panel-editing`) show the recording field.
