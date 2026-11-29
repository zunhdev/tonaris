# Design

## Context

`parseLink()` (TS-40) is the one reading of a pasted link: capture, a link edit (`link.set`), the album form's check as it's typed, a paste onto an open album, and "Open in…"'s app links all go through it. It knows two kinds, `album` and `track`.

## Decisions

- **A third kind, `playlist`.** `LinkKind` gains it, so `sameLink()`, `linkEntityId()` (`playlist:{id}`) and the canonical URL follow from the same table as albums and tracks. Every reader that accepts what `parseLink()` accepts takes playlists with no change of its own: `link.set`, the field check, the paste, MCP's `set_link`.
- **Capture refuses it in `identify()`,** after the short link is read, so a `spotify.link` that leads to a playlist is refused too. No provider is asked. The API's capture fixtures refuse it the same way, through the same exported failure.
- **Forms and canonical URLs:**

  | Service | Accepted | Canonical |
  | --- | --- | --- |
  | Spotify | `open.spotify.com/(intl-xx/)?playlist/{id}`, `spotify:playlist:{id}` | `https://open.spotify.com/playlist/{id}` |
  | Apple Music | `music.apple.com/({sf}/)?playlist/({slug}/)?pl.{id}` | `https://music.apple.com/{sf}/playlist/pl.{id}`, the storefront as pasted; Apple redirects it to the slugged page (checked 29 November 2026) |
  | Qobuz | `open.` and `play.qobuz.com/playlist/{id}`; `www.qobuz.com/({locale}/)?playlists/{slug}/{id}` | `https://open.qobuz.com/playlist/{id}` |
  | Tidal | `tidal.com/(browse/)?playlist/{uuid}`, `listen.` and `www.`, `/u` and `?u` dropped | `https://tidal.com/playlist/{uuid}`, lowercased |
  | YouTube Music | `/playlist?list=` or `/watch?v=…&list=` with a `PL…` or `RDCLAK5uy_…` list | `https://music.youtube.com/playlist?list={id}` |

- **YouTube's other lists stay refused.** Mixes (`RD…`), Liked Music and Watch Later are personal or change by themselves, so they can't stand for an album.
- **App links** follow the album forms: `spotify:playlist:{id}`; Apple's canonical URL with `music:`; `tidal://playlist/{uuid}`, since Tidal's handler opens tidal.com's paths (TON-47's spike); `qobuzapp://playlist/{id}`, Qobuz's album route with the kind changed, which can't be read locally.

## Risks

- Qobuz's store playlist page answered 403 to a plain request, so its form is taken from Qobuz's site, not measured. The `open.` form, which the app shares, answered 200.
- Whether the Qobuz app opens `qobuzapp://playlist/{id}` is for the creator's hand check, as the album route was.
