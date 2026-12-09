# Design

## Context

The folders-and-lists limit has been 2,000 since 21 October 2026 (TS-18). The creator keeps many small lists: 1,484 lists and 278 folders for 6,439 albums.

## Decisions

### 1. One constant

`maxContainers` becomes 10,000 in `packages/domain/src/limits.ts`. The refusal's message, Help's limits page (`apps/web/src/help/limits.ts`) and MCP's overview read the constant, so only a test title and the docs state the number.

Nothing else is sized by it:
- The hierarchy's recursive queries walk one path or one subtree, at most 32 levels deep (TS-31).
- The sidebar draws the rows of open folders only. "Find a list" and "Move to" find by typing and show 50 results at most.
- Arranging a view of 10,000 folders and lists sends 10,000 keys, within `maxOrderItems` (50,000) and the API's 8 MiB request limit.
- A Trash of more than 5,000 units is already emptied in several purges (TON-148).

### 2. A workload of many small lists

`scaledWorkload(albums, containers)` gives the owner `containers` folders and lists, 84% lists, the creator's split. At both limits that is 8,400 lists and 1,600 folders for 50,000 albums: about 11 entries per list. `WORKLOAD_CONTAINERS=10000` seeds it for `test:perf`.

### 3. One measurement at the new limit

`test:perf` runs at 50,000 albums twice: with the 1,620 folders and lists `scaledWorkload` gives today, and with 10,000. The difference is the cost of the folders and lists alone.

## Risks / Trade-offs

- **[The browser holds every folder and list]** → The workspace builds one model over the whole collection (TON-289). The measurement shows what 10,000 adds.
- **[MCP's overview lists 500 items of the tree]** → Unchanged: a larger tree is marked incomplete, and agents browse with `list_container`.
