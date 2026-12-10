## ADDED Requirements

### Requirement: A workspace opened again starts from the browser's copy
The browser SHALL keep a copy of the owner's collection, current to the last change it received, and a workspace opened again SHALL show it at once, then receive only the changes saved since (Q-01, TS-24). A copy written for another data shape, not updated for 30 days, or one the stream can't continue SHALL not be used: the data SHALL be loaded again and a new copy kept. Being signed out SHALL delete the copy.

#### Scenario: Opening again
- **WHEN** an owner opens their workspace again after another session saved changes meanwhile
- **THEN** it shows the collection from the browser's copy without loading the whole collection, then shows the changes saved since

#### Scenario: A copy the stream can't continue
- **WHEN** the stream tells a workspace opened from its copy to load the data again
- **THEN** it loads the owner's data, and the copy is replaced by it

#### Scenario: Being signed out
- **WHEN** a workspace's session has ended elsewhere and the server refuses it as unauthenticated
- **THEN** the browser's copy of the collection is deleted

### Requirement: A workspace is current once its stream is live
After replaying the changes saved since the client's cursor, the owner's stream SHALL say once that it is live, with the `seq` it reached (TS-23). Until its stream has been live, a workspace SHALL not call a folder, list or album missing.

#### Scenario: A link to a list made meanwhile
- **WHEN** an owner opens a link to a list another session made since their workspace's copy was last written
- **THEN** the page shows the list's loading header, not "Not available", until the stream is live, then the list

#### Scenario: A tab behind the leading tab
- **WHEN** a second tab opens from a copy older than what the leading tab has received
- **THEN** it loads the owner's data again before it reports being live

### Requirement: The owner's data is sent a page at a time
The server SHALL read and compress the owner's data a page at a time, never holding the whole collection at once, so loading a 50,000-album collection keeps the API well under its memory (TS-24, TS-120). The response SHALL be the same data as read at once, and SHALL be sent only once it is complete.

#### Scenario: A collection over one page
- **WHEN** a client loads an owner's data whose albums and list entries fill several pages
- **THEN** the response, gzipped or not, holds every record once and is the same data as read at once

## MODIFIED Requirements

### Requirement: Signing out asks about unsent edits, and clears the browser
Signing out SHALL delete the account's Tonaris data kept in the browser: unsent edits, the review queue and the copy of the collection (FR-11.1, FR-09.3, decided 22 October 2026; TON-288). If edits are still unsent, it SHALL first ask, naming how many, and cancelling SHALL leave everything as it was.

#### Scenario: Signing out with unsent edits
- **WHEN** an owner with 2 unsent edits chooses Sign out
- **THEN** they are asked whether to sign out although 2 changes haven't been saved; confirming signs out and clears the browser's Tonaris data, and cancelling keeps them signed in with the edits still queued
