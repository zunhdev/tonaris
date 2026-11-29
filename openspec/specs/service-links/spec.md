# service-links Specification

## Purpose
An album's links to Spotify, Apple Music, Qobuz, Tidal and YouTube Music: at most one per service, kept as canonical URLs, synced to every session of the owner, and added, replaced or removed by hand with the same reading capture uses (FR-06.2–FR-06.4).

## Requirements

### Requirement: An album has at most one link per service, kept canonical
A saved album SHALL have at most one current link for each of Spotify, Apple Music, Qobuz, Tidal and YouTube Music (FR-06.2). A link SHALL be stored as its canonical URL (TS-40), whatever form it was pasted in, and links SHALL be optional for every album.

#### Scenario: A pasted variant is stored canonical
- **WHEN** an owner adds `https://open.spotify.com/intl-de/album/1KQ1Pf4ikoK1jBbOtOHvOv?si=abc` as an album's Spotify link
- **THEN** the album's Spotify link is `https://open.spotify.com/album/1KQ1Pf4ikoK1jBbOtOHvOv`

#### Scenario: Replacing keeps one link
- **WHEN** an album has a Spotify link and the owner sets another Spotify link
- **THEN** the album has only the new Spotify link, and its links for other services are unchanged

#### Scenario: A short link is followed
- **WHEN** an owner adds a `spotify.link` short link that leads to an album
- **THEN** the album's Spotify link is that album's canonical URL

#### Scenario: A YouTube Music track link
- **WHEN** an owner adds `https://www.youtube.com/watch?v=lYBUbBu4W08&list=OLAK5uy_nWC5iqagpZUFETQCWd8k-Fi_Ec3cWwClM` as an album's YouTube Music link
- **THEN** the album's YouTube Music link is `https://music.youtube.com/playlist?list=OLAK5uy_nWC5iqagpZUFETQCWd8k-Fi_Ec3cWwClM`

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

### Requirement: A link changed elsewhere is a conflict
A link edit SHALL name the link the person last saw. When the album's link for that service has changed since, the edit SHALL be a conflict that changes nothing and shows both values for review (TS-21, FR-09.4). Setting the link it already has SHALL change nothing.

#### Scenario: Replaced in another session
- **WHEN** a session replaces an album's Spotify link while another session, which still shows the old one, removes it
- **THEN** the removal is a conflict, and the album keeps the replacement

#### Scenario: The same link again
- **WHEN** an owner sets an album's Spotify link to the URL it already has
- **THEN** nothing changes, and the edit is confirmed

### Requirement: A kept link changes only through an explicit edit
When capture keeps an album's link and reports a different pasted one (FR-06.4), the album's link SHALL change only when the person replaces it. Replacing it with the reported alternative SHALL be an ordinary link edit, and the membership the capture applied SHALL stay.

#### Scenario: Replacing with the reported alternative
- **WHEN** a capture kept an album's Spotify link and reported the pasted one, and the owner then sets the album's Spotify link to the pasted one
- **THEN** the album's Spotify link is the pasted one, and the album stays in the list the capture added it to

### Requirement: Links reach every session of the owner
An album's links SHALL reach every session of its owner: in the data a session loads, and as they change, whether a person, an edit elsewhere or a capture changed them (FR-09.1).

#### Scenario: A captured link reaches the app
- **WHEN** a capture saves an album with its Spotify link
- **THEN** the owner's open sessions show the album's Spotify link without reloading

#### Scenario: An edit reaches another session
- **WHEN** an owner removes an album's Qobuz link in one session
- **THEN** their other open sessions no longer show it

### Requirement: Opening an album is an explicit choice of service
Opening an album SHALL offer only the services it has links for, and the person SHALL choose one every time (FR-06.5): no service is preselected or remembered, and a single link is still a choice. The choice SHALL be offered from an album's row and from the keyboard, for the inspector's or the focused album. An album's row SHALL also name each service it has a link for, and its card those that fit, each a link that opens it without opening the album's details.

#### Scenario: Two links
- **WHEN** an owner opens the chooser for an album with Spotify and Tidal links
- **THEN** it offers "Open in Spotify" and "Open in Tidal", in that order, and nothing else

#### Scenario: One link
- **WHEN** an album has only an Apple Music link
- **THEN** the chooser still opens, offering "Open in Apple Music"

#### Scenario: No links
- **WHEN** an owner asks to open an album without links
- **THEN** no chooser opens, and they are told the album has no links

#### Scenario: A link on a card or a row
- **WHEN** an owner clicks "Tidal" under an album's card, or in its row
- **THEN** Tidal opens where their link setting says, and the album's details don't open

### Requirement: Links open the web page or the app, as the person's setting says
Each signed-in person SHALL choose whether service links open the service's web page or its app (FR-06.6). The setting SHALL be saved to the account and reach their other sessions (FR-11.8), and SHALL start as the web page. Every link they open SHALL follow it: in the chooser, the album's details and shared content. Guests' links SHALL open the web pages. A link SHALL never open another service or another release.

#### Scenario: Web pages, until the person chooses
- **WHEN** an owner who never changed the setting chooses "Open in Spotify" for an album
- **THEN** the album's canonical Spotify page opens in a new tab

#### Scenario: The apps
- **WHEN** an owner sets "Open links in" to App, then opens an album's Tidal link from the chooser or its details
- **THEN** `tidal://album/{id}` opens, on this device and after a reload

#### Scenario: A guest
- **WHEN** a guest opens a shared album's Spotify link
- **THEN** its canonical Spotify page opens, with no referrer

#### Scenario: A stale setting
- **WHEN** a session changes the setting with a base that isn't the saved setting
- **THEN** the write is a conflict, and the saved setting stays

### Requirement: The album panel's links read as links
In the album panel, each service's link SHALL be shown in Tonaris's link colour, underlined, with a mark that it opens outside Tonaris (FR-06.2, FR-06.6, TON-123). It SHALL show no service logo (DS-19).

#### Scenario: A Spotify link in the panel
- **WHEN** an owner opens an album with a Spotify link
- **THEN** the panel shows the link's address in the link colour, underlined, followed by ↗, named "Open in Spotify"

### Requirement: The list's service names read as links
In an album row's Services column and on an album card, each service name SHALL be shown as a link, underlined, with a mark that it opens outside Tonaris, taking the link colour on hover (FR-06.5, TON-125). It SHALL show no service logo (DS-19).

#### Scenario: A row with two services
- **WHEN** an owner views a list holding an album with Spotify and Tidal links
- **THEN** its row shows "Spotify" and "Tidal" underlined, each followed by ↗, each named "Open '{title}' in {service}"

### Requirement: A person chooses the services whose link fields they see
Each person SHALL choose in Settings which streaming services they use, saved to their account and synced (FR-06.3, FR-11.8). The album panel and New album SHALL show empty link fields only for those, while saved links always show and a link from any service can still be pasted (TON-138).

#### Scenario: Qobuz turned off
- **WHEN** a person turns Qobuz and Tidal off, and opens an album with a Tidal link in Editing mode
- **THEN** the panel offers Spotify and Apple Music, not Qobuz, and still shows the Tidal link

### Requirement: YouTube Music links open their page
YouTube Music has no desktop app, so its links SHALL open its web page whatever the link setting (TS-43, decided 31 October 2026). YouTube Music SHALL come after Tidal wherever services are listed.

#### Scenario: App chosen
- **WHEN** an owner whose links open in apps opens an album's YouTube Music link
- **THEN** its `music.youtube.com` page opens in a new tab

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

### Requirement: A card's links that don't fit open from "+N"
An album card SHALL show the service links that fit whole after its year, in the services' order, then "+N" for the rest (FR-06.5, DS-22, TON-280). Clicking "+N" SHALL open the "Open in…" chooser with every service the album has a link for, and SHALL NOT open the album's details.

#### Scenario: Four links on a narrow card
- **WHEN** an album has Spotify, Apple Music, Qobuz and Tidal links, and its card has room for one after the year
- **THEN** the card shows "Spotify" and "+3", and clicking "+3" offers all four services

### Requirement: A person puts their streaming services in their own order
Each person SHALL be able to put the streaming services in their own order in Settings, by dragging a service or with ⌥↑ and ⌥↓, saved to their account and synced (FR-06.3, TON-282). Every list of an album's services and link fields SHALL follow it, and it SHALL never open a service by itself (FR-06.5). Until a person chooses, and for guests, the services keep their usual order.

#### Scenario: Tidal first
- **WHEN** a person drags Tidal to the top of their services in Settings, and opens the chooser for an album with Spotify and Tidal links
- **THEN** it offers "Open in Tidal", then "Open in Spotify"

#### Scenario: By keyboard
- **WHEN** the person focuses YouTube Music's switch and presses ⌥↑
- **THEN** YouTube Music moves a place up, and its switch keeps the focus

#### Scenario: On every device
- **WHEN** the person reloads Tonaris after reordering
- **THEN** the services, and the links on the album's row and card, keep that order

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
