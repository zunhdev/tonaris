# Design

## Context

A workspace loads the owner's whole collection with `GET /v1/sync/bootstrap` (TS-24), then streams changes after its `seq` (TS-23). The change log keeps 30 days (`syncRetentionMs`) and answers an unknown or pruned cursor with `reset`. The account's IndexedDB database holds the outbox and the review queue (`persistence.ts`); signing out and deleting the account delete it (`clearBrowserCopy`). The privacy notice already says the browser keeps a copy of the collection.

## Decisions

### 1. The bootstrap's text, and the changes after it

The copy lives in two stores of the account's database, version 4. `copy` holds the last bootstrap as the JSON text the server sent, under `snapshot`, and each change received after it under its `seq`. `copyMeta` holds `{base, seq, version, savedAt}`: the bootstrap's `seq` and the last change's. Opening again reads the text and the changes in one transaction, parses the text with `bootstrapSchema` as a bootstrap is, and applies the changes in memory (`withChanges`).

A record per row was built first. At 50,000 albums it opened in 5.1 s on the desktop reference, slower than the 3.8 s cold start: reading about 200,000 records cost more than the download. One string opens in 1.9 s.

### 2. Every write checks the `seq`

Each write is one transaction that reads `copyMeta` first. A change applies only when its `seq` is the copy's plus one; a gap deletes the meta, and the copy is gone until the next bootstrap. A bootstrap replaces the copy only if the copy is older. Every tab writes what it receives, so whichever arrives first wins and the others find it done. No lock is needed, and a copy is never half one state and half another.

Changes are written in batches every 100 ms. The engine reads the bootstrap as text, so the copy stores it without writing it out again.

### 3. When the copy isn't used

- **Another shape:** the copy's `version` is a hash of `bootstrapSchema`'s JSON Schema plus a format number. A deploy that changes the shape loads the collection once.
- **Too old:** a copy not written for 30 days or more could need history the log no longer has.
- **Too many changes:** past 10,000 changes on top of its bootstrap (`maxChanges`), opening again loads the collection afresh and starts a new copy.
- **`reset`:** the stream can't continue the copy's `seq`, possibly because it is ahead of the server, as after a restore from backup. The engine clears the copy, so the bootstrap after it writes a new one even at a lower `seq`.
- **Signed out:** a 401 deletes the copy and stops its writes (`forget`).

### 4. The engine loads the copy once

A tab's first load reads the copy. Every later load, after a `reset`, a gap or a follower's resync, bootstraps. Changes replayed after the copy pass through `apply` as on a reconnect, so records changed elsewhere meanwhile are highlighted for a moment (DS-82).

### 5. The bootstrap a page at a time

`readBootstrap` reads the snapshot in one repeatable-read transaction, as before. Albums, list entries, links and manual order are read in keyset pages of 5,000 rows; the other parts are small and read whole. Each page goes to a callback before the next is read. `bootstrapSnapshot`, which tests use, collects the pages.

The route writes each page as JSON text and passes it through `CompressionStream("gzip")` when the client takes gzip. The gzipped bytes are collected and sent whole once the transaction has ended, so a slow client never holds a database connection. The response carries its own `content-encoding`, so the compression plugin passes it on. The bootstrap's OpenAPI entry is unchanged.

### 6. Live once the replay is done

A workspace opened from its copy shows it before the changes saved since arrive. The stream used to give no sign of when they had, and the engine reported `live` as soon as the response opened. So a view could call a list made elsewhere missing, and the browser tests that act right after `live` raced the replay; the full check failed on it now and then.

- **The stream** sends `event: live` with `{seq}` once, after replaying what the log held after the cursor when it connected (`hub.ts`). The OpenAPI document lists it with `change` and `reset`.
- **The engine** reports `live` on that event, not when the response opens. A leader's status messages carry its `seq`. A follower takes `live` only once it has reached that `seq`; one behind it missed changes relayed before it listened, and bootstraps again.
- **The views** gain `current`: the collection has loaded and its engine has been live. "Not available" for a folder, list or album, and the move of TON-34's device layouts, wait for it. Content shows on `ready`, as soon as the copy loads.

## Risks / Trade-offs

- **[The copy takes disk space]** → The bootstrap's text, 40 MB at 50,000 albums, and the changes since. Browsers allow far more per site.
- **[A copy shows before it is current]** → A link to a list made elsewhere since the last visit shows its loading header until the stream is live, usually within a second, then the list (decision 6).
- **[Offline after loading]** → A workspace whose stream never connects is never `current`, so a missing folder, list or album keeps its loading header instead of "Not available".
- **[Mobile stays slow]** → Opening again on the mobile reference takes 7.8 s at 50,000 albums, half the cold start. What remains is parsing and filling the stores at 4× CPU, which TON-289 is about.
- **[A slower bootstrap]** → About 0.1 s more at 50,000 albums (0.51 s instead of 0.40 s locally), from about 50 queries instead of about 14. The work comes in pages, so other requests run between them instead of waiting behind one gzip call.
- **[Uncollected garbage]** → Each bootstrap still makes about 150 MB of short-lived objects and strings. The API's memory peaks at about 140 MB over its resting size. Forcing a GC per page would cut that further, at the cost of stopping the event loop.
