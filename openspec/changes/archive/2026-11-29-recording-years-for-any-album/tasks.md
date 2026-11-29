## 1. The rule

- [x] 1.1 `albumProblem()` accepts an original year or a recording year for any album.
- [x] 1.2 `sortYear()` and `chronology()` follow the recording year whenever an album has one; the fallback stays for a live album without one.
- [x] 1.3 `albums_year_check` accepts either year, in a migration.

## 2. The app and agents

- [x] 2.1 New album shows the recording field for every album, with the year rule in its helper text; the form reads it whatever Live says.
- [x] 2.2 The album panel's Chronology edits the recording years of every album; Properties shows them when the album has them or is live.
- [x] 2.3 One missing-year message for every album.
- [x] 2.4 MCP's field descriptions and `add_albums`'s rule, and the export README, no longer tie recording years to Live.

## 3. Words and tests

- [x] 3.1 FR-02.4, FR-02.6, FR-02.8, FR-05.5, AC-14, the glossary and the decisions log; DS-24, DS-45's year cell, DS-46, DS-47; TS-46 and the `albums` table, as built in TON-326.
- [x] 3.2 Help: "Where album details come from", "Add an album by hand", "Fix an album's details", "Covers or rows" and "The album panel".
- [x] 3.3 Help pictures taken again with `bun run pictures`: New album and the album panel in Editing.
- [x] 3.4 Unit tests: `albumProblem`, `sortYear` and `chronology` for a studio album with a recording year; the form and `albumChoice` (Live off keeps the years; clearing the only year is refused); enrichment stays live-only.
- [x] 3.5 API and database tests: MCP's `add_albums` saves a studio album with only its recording years; the constraint accepts either year, live or not.
- [x] 3.6 Browser test: New album saves a studio album with only a recording year, which shows "rec." and no Live label.
