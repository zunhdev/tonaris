## ADDED Requirements

### Requirement: An album's link can be a playlist
An album's link for a service SHALL be allowed to be a playlist on that service, for an album the service has only in pieces (FR-06.2, TON-325). It SHALL be set, kept canonical and opened as an album link is: by hand, by a paste onto an open album and through MCP, in the web page or the app.

#### Scenario: A Tidal playlist in New album
- **WHEN** an owner adds an album by hand with `https://tidal.com/playlist/b90223df-7808-4c72-97e6-96915f350189` as its Tidal link
- **THEN** the album is saved with that Tidal link

#### Scenario: Opened in the app
- **WHEN** an owner whose links open in apps opens that album's Tidal link
- **THEN** `tidal://playlist/b90223df-7808-4c72-97e6-96915f350189` opens

#### Scenario: Set by an agent
- **WHEN** an agent sets an album's Spotify link to a Spotify playlist link with `set_link`
- **THEN** the album's Spotify link is the playlist's canonical URL

## MODIFIED Requirements

### Requirement: Owners add, replace and remove links by hand
An owner SHALL add, replace and remove an album's links as editable metadata (FR-06.3), in the inspector in Editing mode and in manual entry. A link SHALL be refused, with its reason and nothing changed, when it isn't a supported album, track or playlist link, or is another service's link than the one being set (X-05). Only the owner SHALL edit an album's links.

#### Scenario: Adding a link
- **WHEN** an owner adds an Apple Music album link to an album without one
- **THEN** the album has that Apple Music link

#### Scenario: Removing a link
- **WHEN** an owner removes an album's Tidal link
- **THEN** the album has no Tidal link, and its other links are unchanged

#### Scenario: Another service's link is refused
- **WHEN** an owner sets an album's Spotify link to an Apple Music link
- **THEN** it is refused with a reason naming the services, and the album's links are unchanged

#### Scenario: Unsupported input is refused
- **WHEN** an owner sets an album's Qobuz link to text that isn't a Qobuz album, track or playlist link
- **THEN** it is refused with the reason link capture gives for that input, and nothing changes

#### Scenario: Manual entry saves links with the album
- **WHEN** an owner adds an album by hand with its title, artist, year and a Spotify link
- **THEN** the album is saved with that Spotify link

#### Scenario: Someone else's album
- **WHEN** a person sets a link on an album they don't own
- **THEN** it is refused, and nothing changes

### Requirement: A paste with an album open sets its links
On desktop, with an album open in the inspector and no text field focused, an owner's paste SHALL set each pasted link as the album's link for that link's service, checked as a typed link is (FR-06.3, TON-160). A refused link, or two for one service, SHALL change nothing. It SHALL switch to Editing first, and SHALL say what it did, with Undo.

#### Scenario: Pasting a Tidal link
- **WHEN** an owner with "Bleach" open in the inspector pastes a Tidal album link
- **THEN** "Bleach" has that Tidal link, and no album is captured

#### Scenario: Pasting another Spotify link
- **WHEN** an owner pastes a Spotify album link onto an album with another Spotify link, then chooses Undo
- **THEN** the album has the pasted link, then its own again

#### Scenario: Pasting a playlist
- **WHEN** an owner pastes a Tidal playlist link onto an open album
- **THEN** the album's Tidal link is that playlist, and no album is captured

#### Scenario: Pasting an artist
- **WHEN** an owner pastes a Spotify artist link onto an open album
- **THEN** it is refused with the reason link capture gives, and the album's links are unchanged
