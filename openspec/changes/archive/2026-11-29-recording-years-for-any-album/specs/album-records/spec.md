## ADDED Requirements

### Requirement: Any album can have a recording year
Any album, live or not, SHALL take a recording year or range, in manual entry, the inspector, a row's year and MCP (FR-02.8, TON-326). Switching Live on or off SHALL keep an album's recording years. Enrichment SHALL still fill recording years only for a live album (TS-46).

#### Scenario: A studio album recorded earlier
- **WHEN** an owner in Editing mode enters the recording years "1956–1960" for the studio album 'Symphonies', released 2012
- **THEN** it shows "rec. 1956–1960" in every list it is in, with no Live label, and the hint says it sorts by the recording year

#### Scenario: Live off keeps the years
- **WHEN** an owner switches Live off for an album recorded 1956–1960 that has no original year
- **THEN** it is no longer live, and still shows "rec. 1956–1960"

#### Scenario: Entered by hand
- **WHEN** an owner adds 'Both Directions at Once' by hand with the recording year 1963 and no original year, Live off
- **THEN** it is saved, not live, showing "rec. 1963"

#### Scenario: Enrichment stays live-only
- **WHEN** an album that isn't live is enriched from a release group with recording dates
- **THEN** it gets no recording years

### Requirement: Every saved album has a title, an artist and a year
Every saved album SHALL have a title, an artist credit and a year: its original release year, its recording year or range, or both, whether or not it is live (FR-02.6, TON-326). Creating an album without them, or an edit that would clear one, SHALL be rejected, naming each missing value. Missing values SHALL never be filled in.

#### Scenario: A new album needs the required information
- **WHEN** an album is saved with a blank title, or a blank artist, or no year
- **THEN** it is rejected, naming each missing value, and nothing is saved

#### Scenario: A live album's recording year is its year
- **WHEN** a live album is saved with a recording year and no original release year
- **THEN** it is saved, and its original release year stays unknown

#### Scenario: A studio album's recording year is its year
- **WHEN** an album that isn't live is saved with only a recording year
- **THEN** it is saved, and its original release year stays unknown

#### Scenario: Edits can't clear a required value
- **WHEN** an owner edits an album to clear its artist, or its only year
- **THEN** the edit is rejected and the saved album keeps its values

### Requirement: Album edits keep an album's required information
An edit in the inspector that FR-02.6 or a year's format refuses SHALL keep the field open with the reason, and send nothing (X-05). Required values SHALL never be invented: an edit that would leave an album without a year SHALL be refused.

#### Scenario: Clearing the only year
- **WHEN** an owner clears the recording years of an album that has no original year
- **THEN** it is refused with "Give the album its recording year or its release year.", and the years stay

## REMOVED Requirements

### Requirement: Every saved album has a title, an artist and its year
**Reason**: A recording year now stands in for any album's year, not only a live one's (TON-326, 29 November 2026), which its scenario "A recording year doesn't stand in for a studio album's year" denied.
**Migration**: "Every saved album has a title, an artist and a year" states the wider rule, with the same scenarios otherwise.

### Requirement: Album edits keep the required information
**Reason**: Switching Live off no longer clears an album's year, so its scenario "Live off without an original year" no longer holds (TON-326).
**Migration**: "Album edits keep an album's required information" keeps the rule, with clearing the only year as its scenario.
