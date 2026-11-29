## MODIFIED Requirements

### Requirement: Albums sort by their chronological year
Sorting by year SHALL use each album's chronological year (FR-05.5, FR-05.6, TON-326): its recording year, or the first year of its recording range, in both directions, whenever it has one, live or not; otherwise its original release year. A reissue's year SHALL never be used.

#### Scenario: Live albums by recording year
- **WHEN** a list holds the live album 'Live at the Rainbow', recorded 1978–1982 and released 1984, and the studio album 'Heaven and Hell' from 1980, sorted by year ascending
- **THEN** 'Live at the Rainbow' comes first, sorted as 1978

#### Scenario: A studio album by its recording year
- **WHEN** a list holds 'Both Directions at Once', not live, recorded 1963 and released 2018, and 'A Love Supreme' from 1965, sorted by year ascending
- **THEN** 'Both Directions at Once' comes first, sorted as 1963

#### Scenario: Unknown recording year
- **WHEN** a live album released in 1979 has no recording year
- **THEN** it sorts as 1979

### Requirement: The year shows how it was decided
The year in rows and cards SHALL show which year an album sorts by (DS-24, AC-14). A recording year or full range SHALL carry a `rec.` prefix, whether or not the album is live (TON-326). A live album with an unknown recording year SHALL show its release year with a fallback marker, labelled "Recording year unknown — sorted by release year" for pointer and assistive technology alike.

#### Scenario: A recording range
- **WHEN** a list shows a live album recorded 1978–1982
- **THEN** its year reads "rec. 1978–1982"

#### Scenario: A studio album's recording range
- **WHEN** a list shows an album that isn't live, recorded 1956–1960
- **THEN** its year reads "rec. 1956–1960", with no fallback marker

#### Scenario: The release-year fallback
- **WHEN** a list shows a live album released in 1979 with no recording year
- **THEN** its year reads 1979 with the fallback marker, and its accessible label says "Recording year unknown — sorted by release year"
