# Design

## Context

One rule decides an album's year everywhere: `isLive === true && recordingYearStart !== null`. It sits in `albumProblem()` (what an album needs, FR-02.6), `sortYear()` and `chronology()` (how it sorts and shows, FR-05.5, DS-24), the `albums_year_check` constraint, and the album form and panel, which show the recording field only while Live is on.

## Decisions

- **The recording year alone decides.** `sortYear()` is `recordingYearStart ?? originalYear`; `chronology()` marks `recorded` whenever there's a recording year, and `fallback` only for a live album with no recording year. Every view, the search palette, guest pages, the export's Markdown and the server's reads already go through these two, so they follow.
- **The applicable year is either year.** `albumProblem()` and the constraint accept an original year or a recording start year; Live plays no part. The constraint is replaced in a migration; every saved row already passes the wider rule.
- **One missing-year message.** "Give the album its recording year or its release year." for every album, as either year now fills it.
- **The recording field shows always:** in New album after the original year, and in the panel's Chronology in Editing. Properties in Viewing shows it when the album has one or is live.
- **Enrichment stays live-only** (TS-46): `planEnrichment()` fills recording years only for a live album, so the 6,000 saved albums keep their years and order, and a person's "not live" still keeps MusicBrainz's dates out.
- **Live off keeps the years.** Nothing clears recording years when Live changes, and with the wider rule it's no longer refused for an album that has only a recording year.

## Risks

- A studio album an owner gives a recording year moves in Year order to where it was recorded. That's the point, and the "rec." prefix says why.
- **Hidden recording years come to light.** The database always stored recording years on any album; only their use needed Live. An album switched from Live to not live before this change, or given recording years by an agent, kept them unseen, and now shows and sorts by them. They're recording dates someone or MusicBrainz gave it, so they're kept rather than cleared in the migration.
