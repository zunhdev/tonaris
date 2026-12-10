# Proposal

Linear: TON-288 (Feature). Implements Q-01 at 50,000 albums. Tech: TS-22, TS-23, TS-24, TS-120. Done when a 50,000-album account opened again on the desktop reference shows its collection within 2.5 s, the mobile time is reported, signing out or being signed out deletes the browser's copy, and a full 50,000-album bootstrap peaks well under the API's 512 MB.

## Why

TON-287 raised the album limit to 50,000. At that size every open downloads and loads the whole collection: 3.4 s on the desktop reference and 14.6 s on mobile, against a 2.5 s target. The browser keeps only unsent edits between visits, so each reload, new tab and launch pays it again.

The API builds that bootstrap whole in memory and gzips it in one call. Locally, ten 50,000-album bootstraps took the API from 110 MB to 711 MB. Production's API runs on 512 MB, so one large account could restart it and drop every open stream.

## What Changes

- **The browser keeps a copy of the collection** in the account's IndexedDB database: the last bootstrap and the changes received after it. Opening again shows the copy at once and streams only the changes saved since.
- **The copy is dropped** when it can't be trusted or has grown long: written for another snapshot shape, older than the 30 days of kept history, holding more than 10,000 changes, or answered with `reset`. The next bootstrap writes a new one.
- **The stream says when it is live:** one `live` event once it has replayed the changes saved since the cursor. Until then, a workspace opened from its copy doesn't call a folder, list or album missing.
- **Being signed out deletes the copy.** Signing out and deleting the account already delete the whole database.
- **The API builds the bootstrap a page at a time** and gzips it as it goes, so it never holds the whole collection as objects or as one JSON string.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sync-and-conflicts`: a workspace opened again starts from the browser's copy; it is current once its stream is live; the bootstrap is built a page at a time; signing out also deletes the copy.

## Impact

- **`apps/web`:** `client/sync/stored-copy.ts` (new), the engine, the tab messages, the account database (version 4), the sync provider, `current` in the collection data and the views that use it, the perf page and its suite.
- **`apps/api`:** `sync/bootstrap.ts` (new), the bootstrap route, `presentAlbum`, the stream's `live` event and its OpenAPI entry.
- **`packages/domain`:** `streamLiveSchema`.
- **`packages/db`:** `readBootstrap`, with `bootstrapSnapshot` built on it.
- **Docs:** TS-22, TS-23 and TS-24 as built, and the performance report.
