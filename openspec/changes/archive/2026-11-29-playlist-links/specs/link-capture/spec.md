## ADDED Requirements

### Requirement: Playlist links of the launch services are recognised
A Spotify, Apple Music, Qobuz, Tidal or YouTube Music playlist link SHALL be recognised as a `playlist`, with its id and canonical URL (FR-06.2, TS-40, TON-325), in the share forms albums have. A YouTube list SHALL be a playlist only when someone made it or YouTube Music did (`PL…`, `RDCLAK5uy_…`). A playlist SHALL be the same link as another only with the same service and id.

#### Scenario: A Tidal playlist
- **WHEN** a link `https://tidal.com/browse/playlist/B90223DF-7808-4C72-97E6-96915F350189?u` is pasted
- **THEN** it is a Tidal playlist with canonical URL `https://tidal.com/playlist/b90223df-7808-4c72-97e6-96915f350189`

#### Scenario: An Apple Music playlist
- **WHEN** a link `https://music.apple.com/us/playlist/todays-hits/pl.f4d106fed2bd41149aaacabb233eb5eb` is pasted
- **THEN** it is an Apple Music playlist with canonical URL `https://music.apple.com/us/playlist/pl.f4d106fed2bd41149aaacabb233eb5eb`

#### Scenario: A YouTube mix
- **WHEN** a link `https://music.youtube.com/playlist?list=RDAMVMlYBUbBu4W08` is pasted
- **THEN** it fails with `unsupported_link`, saying to copy an album's or a playlist's link from Share

### Requirement: Capture refuses a playlist link
Capture SHALL refuse a playlist link with `unsupported_link` and a reason saying to add the album by hand with the playlist as its link (FR-02.3, TON-325, decided 29 November 2026), after no request but a short link's. Enter manually SHALL keep the link in its service's field.

#### Scenario: A short link to a playlist
- **WHEN** a `spotify.link` short link that leads to a Spotify playlist is captured
- **THEN** it fails with `unsupported_link` once the short link is followed, and no other request is made

#### Scenario: Enter manually
- **WHEN** a person chooses Enter manually on a capture of a Tidal playlist link that failed
- **THEN** the New album form opens with that link in its Tidal field

## MODIFIED Requirements

### Requirement: Unsupported input is explained
Input that isn't an album, track or playlist link of the launch services SHALL fail with `unsupported_link` and a reason for people (FR-02.3), and nothing is fetched for it. The reason SHALL say whether the input isn't such a link at all, is a link of a supported service that names none of them, or looks incomplete. A YouTube link that names no album or playlist SHALL point to YouTube Music's Share menu.

#### Scenario: A playlist
- **WHEN** a link `https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M` is captured
- **THEN** it fails with `unsupported_link`, saying a Spotify playlist isn't an album Tonaris can look up

#### Scenario: An artist
- **WHEN** a link `https://open.spotify.com/artist/0oSGxfWSnnOXhD2fKuz2Gy` is pasted
- **THEN** it fails with `unsupported_link`, saying the Spotify link doesn't name an album, track or playlist

#### Scenario: Another site
- **WHEN** a link `https://soundcloud.com/x` or the text "Kind of Blue" is pasted
- **THEN** it fails with `unsupported_link`, saying it isn't a Spotify, Apple Music, Qobuz, Tidal or YouTube Music album or track link

#### Scenario: A YouTube video alone
- **WHEN** a link `https://www.youtube.com/watch?v=dQw4w9WgXcQ` is pasted
- **THEN** it fails with `unsupported_link`, saying to copy the album's link from YouTube Music's Share menu

#### Scenario: An incomplete link
- **WHEN** a link `https://open.spotify.com/album/1KVGLuPtrM` is pasted
- **THEN** it fails with `unsupported_link`, saying the link looks incomplete
