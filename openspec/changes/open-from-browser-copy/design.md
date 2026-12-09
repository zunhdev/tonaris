# Design

## Context

A workspace loads the owner's whole collection with `GET /v1/sync/bootstrap` (TS-24), then streams changes after its `seq` (TS-23). The change log keeps 30 days (`syncRetentionMs`) and answers an unknown or pruned cursor with `reset`. The account's IndexedDB database holds the outbox and the review queue (`persistence.ts`); signing out and deleting the account delete it (`clearBrowserCopy`). The privacy notice already says the browser keeps a copy of the collection.

## Decisions

### 1. One record per row

The copy lives in two stores of the account's database, version 4: `copy` holds one record per row, keyed `{entity}:{id}` with the ID its changes carry (`album:{id}`, `membership:{listId}:{albumId}`), and `copyMeta` holds `{seq, version, savedAt}`. A change is then one put or one delete, and each entity's rows are one key range for `getAll`.

### 2. Every write checks the `seq`

Each write is one transaction that reads `copyMeta` first. A change applies only when its `seq` is the copy's plus one; a gap deletes the meta, and the copy is gone until the next bootstrap. A snapshot replaces the copy only if the copy is older. Every tab writes what it receives, so whichever arrives first wins and the others find it done. No lock is needed, and a copy is never half one state and half another.

Changes are written in batches every 100 ms. A snapshot is written in chunks of 2,000 rows, each started from the last one's success, inside the same transaction.

### 3. When the copy isn't used

- **Another shape:** the copy's `version` is a hash of `bootstrapSchema`'s JSON Schema plus a format number. A deploy that changes the shape loads the collection once.
- **Too old:** a copy not written for 30 days or more could need history the log no longer has.
- **`reset`:** the stream can't continue the copy's `seq`, possibly because it is ahead of the server, as after a restore from backup. The engine clears the copy, so the bootstrap after it writes a new one even at a lower `seq`.
- **Signed out:** a 401 deletes the copy and stops its writes (`forget`).

### 4. The engine loads the copy once

A tab's first load reads the copy. Every later load, after a `reset`, a gap or a follower's resync, bootstraps. Changes replayed after the copy pass through `apply` as on a reconnect, so records changed elsewhere meanwhile are highlighted for a moment (DS-82).

### 5. The bootstrap a page at a time

`readBootstrap` reads the snapshot in one repeatable-read transaction, as before. Albums, list entries, links and manual order are read in keyset pages of 5,000 rows; the other parts are small and read whole. Each page goes to a callback before the next is read. `bootstrapSnapshot`, which tests use, collects the pages.

The route writes each page as JSON text and passes it through `CompressionStream("gzip")` when the client takes gzip. The gzipped bytes are collected and sent whole once the transaction has ended, so a slow client never holds a database connection. The response carries its own `content-encoding`, so the compression plugin passes it on. The OpenAPI document is unchanged.

## Risks / Trade-offs

- **[The copy takes disk space]** → About the size of the raw bootstrap: 40 MB at 50,000 albums. Browsers allow far more per site.
- **[A slower bootstrap]** → About 0.1 s more at 50,000 albums, from about 40 queries instead of 12. The work comes in pages, so other requests run between them instead of waiting behind one gzip call.
- **[Uncollected garbage]** → Each bootstrap still makes about 150 MB of short-lived objects and strings. The API's memory peaks at about 140 MB over its resting size. Forcing a GC per page would cut that further, at the cost of stopping the event loop.
