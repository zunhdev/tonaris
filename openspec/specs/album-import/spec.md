# album-import Specification

## Purpose

Adds many albums at once from an album list, a JSON document of albums with their values and links in a format Help documents, such as album-covers prints: checked whole, offered as a checklist, and saved as the person's own values without asking any metadata source.

## Requirements

### Requirement: An album list is checked whole before it is offered
Add albums SHALL read pasted text that starts with a JSON object as an album list in the format Help documents (FR-02.13, TS-137); fields the format doesn't name SHALL be ignored. The whole list SHALL be checked first, each album against FR-02.6, FR-03.4 and the link rules (FR-02.1), and a list that doesn't fit SHALL be refused with a reason naming the album, offering nothing.

#### Scenario: album-covers' output
- **WHEN** a person pastes album-covers' `--json` output for an artist into Add albums
- **THEN** it is read as an album list of that artist's albums, with their titles, years, types, covers and links

#### Scenario: A list that doesn't fit
- **WHEN** an album list's third album, "Iowa", has the release date `2001/08/28`
- **THEN** nothing is offered, and Links says that Album 3 ('Iowa')'s release_date isn't a date like 2001, 2001-08 or 2001-08-28

### Requirement: An album list is offered as a checklist
An album list that fits SHALL be offered as a checklist of its albums, all ticked, each with its year and release type, and those already in the destination list SHALL be marked (FR-02.13). Pasting an album list onto a list SHALL open Add albums with it, adding into that list.

#### Scenario: Pasted onto a list
- **WHEN** a person pastes an album list onto a list and unticks one album
- **THEN** Add albums shows every album, all but that one ticked, and Add saves only the ticked ones into that list

### Requirement: An imported album keeps the list's values and asks no source
Each chosen album SHALL be saved with the list's title, artist, year, release type, cover and link as the user's own values, without being identified or enriched and without counting toward the hourly capture limit; the album and batch limits SHALL apply (FR-02.13, FR-15).

#### Scenario: Saved as given
- **WHEN** a person imports an album list's chosen albums into a list
- **THEN** they are in the list with the list's values and links, and no metadata source was asked

#### Scenario: Past the hourly capture limit
- **WHEN** a person who has captured 100 albums from links in the last hour imports an album list
- **THEN** its albums are saved

### Requirement: An album with the same link is reused
An album the owner already has with the same link, in Trash or not, SHALL be reused for the membership: it keeps its values and gets only those it lacks, and one in Trash comes back into that list only (FR-02.13, FR-02.9, FR-03.3, FR-14.4). Nothing else SHALL make two albums the same.

#### Scenario: Already in the collection
- **WHEN** an album list holds the link of an album the owner already has without a cover
- **THEN** that album joins the list, keeps its title and year, and gets the list's cover

#### Scenario: Same title, different link
- **WHEN** an album list holds an album with the title and artist of one the owner has, under another link
- **THEN** a new album is saved
