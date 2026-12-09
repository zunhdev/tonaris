## 1. The browser's copy

- [x] 1.1 The account database's version 4 with the `copy` and `copyMeta` stores, and `openAccountDatabase` for the copy (design decision 1).
- [x] 1.2 `stored-copy.ts`: load, replace, apply in `seq` order, clear and forget, in IndexedDB and in memory for the Bun tests, with tests of `withChanges` and the order rules (design decisions 1–3).
- [x] 1.3 The engine loads the copy once, writes every bootstrap and change to it, clears it on `reset` and forgets it when signed out; the sync provider passes it (design decisions 3 and 4).
- [x] 1.4 Engine tests: opening again without a bootstrap, a copy the server can't continue, a follower tab, being signed out. A browser test of opening again in Chromium.

## 2. The bootstrap a page at a time

- [x] 2.1 `readBootstrap` in keyset pages, and `bootstrapSnapshot` built on it, with a test at two rows a page (design decision 5).
- [x] 2.2 The route writes each page as JSON and gzips it as it goes (`sync/bootstrap.ts`), with a test that it matches the snapshot read at once, plain and gzipped.

## 3. Measuring

- [x] 3.1 The perf suite opens again from the copy at 50,000 albums on both references.
- [x] 3.2 The API's memory over ten 50,000-album bootstraps, old and new code.

## 4. Words

- [x] 4.1 TS-22 and TS-24 as built, and the performance report.
