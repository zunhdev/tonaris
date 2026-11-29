## 1. Reading playlist links

- [x] 1.1 `playlist` in `linkKinds`; `linkEntityId()` gives `playlist:{id}`.
- [x] 1.2 Each service's playlist id pattern and canonical URL in `services.ts`, and its forms in `parseLink()`, with the "doesn't name an album, track or playlist" reason and YouTube's refusal of mixes.
- [x] 1.3 `identify()` refuses a playlist after the short link is read; the API's capture fixtures refuse it the same way.
- [x] 1.4 `appLink()` gives each service's app link for a playlist.
- [x] 1.5 The link fields' placeholder and MCP's `set_link` description name playlists.

## 2. Words and tests

- [x] 2.1 TS-40, TS-43, DS-48's reasons, FR-06.2 and the decisions log record it, as built in TON-325.
- [x] 2.2 Help's "Services and links Tonaris reads" says a playlist can be an album's link but can't add an album, and the pages listing the links that work mention it.
- [x] 2.3 New album's Help picture taken again with `bun run pictures`, for its placeholder.
- [x] 2.4 Unit tests: each service's playlist forms and canonical URL, YouTube's refused lists, the artist reason, capture's refusal with no request, a short link to a playlist, app links, the field check and a paste.
- [x] 2.5 API tests: `link.set` saves a playlist, canonical; MCP's `add_albums` refuses one and `set_link` saves it.
- [x] 2.6 Browser test: a Tidal playlist in New album is saved, canonical, and a paste of an artist link onto an open album is refused.
