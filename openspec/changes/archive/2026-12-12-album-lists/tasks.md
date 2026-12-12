## 1. Saving an album from a list

- [x] 1.1 `album.import` in the mutations, with `importAlbum()`, `planGaps()`, capture's `reuse()` with values to fill, and `findLinkedAlbum` in both stores (design decisions 3 and 4).
- [x] 1.2 Domain tests: a new album with its values as `user` and no release group, Unsorted, no match by title, reuse with gaps filled, a repeat, Trash, the values check, link refusals, the album limit, an editor in a share; `album.import` in the DRIFT-055 list of mutations taking the owner's lock.
- [x] 1.3 The API's `prepareImportLink` and the runner's case, with tests: a batch saved with links and covers, a repeat, no capture limit, refused links and a missing year (design decision 5).
- [x] 1.4 The OpenAPI document regenerated.

## 2. Reading a list

- [x] 2.1 `album-list.ts`: the format, the check and the mapping, with tests of album-covers' real output, the general format and every refusal (design decisions 1 and 2).

## 3. Add albums

- [x] 3.1 The checklist in Add albums, paste onto a list opening it, and `client.imports` sending the chosen albums as one request (design decision 3).
- [x] 3.2 Placeholder rows, the panel, save-state words and resubmit for `album.import`.
- [x] 3.3 A browser test: an album list pasted onto a list, one album unticked, the rest saved into the list; a refused list shows its reason.

## 4. Words

- [x] 4.1 Help: `add-albums/import-an-album-list` with the format, links from `paste-links` and `questions`, golden searches.
- [x] 4.2 Take the pictures again with `bun run pictures`: `add-albums-dialog` and the new `add-albums-album-list`.
- [x] 4.3 FR-02.13, AC-54, DS-48 and TS-137.
