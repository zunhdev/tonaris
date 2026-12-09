# Proposal

Linear: TON-329 (Feature). Implements FR-15.4. Tech: TS-18, TS-31, TS-120. Done when a 10,001st folder or list is refused with the new number, Help's limits page and MCP's overview show the new limit, and the PR reports one measurement at 10,000 folders and lists.

## Why

On 9 December 2026 the creator asked to raise the folders-and-lists limit from 2,000 to 10,000. Their account holds 1,842 of 2,000 with 6,439 albums, about 4 albums per list. At that rate, 2,000 folders and lists run out near 8,000 albums, far below the album limit of 50,000.

## What Changes

- **Folders and lists per account, Trash included:** 10,000, up from 2,000 (FR-15.4, TS-18). The refusal, Help's limits page and MCP's overview all read the new number.
- **The workload seeder** takes `WORKLOAD_CONTAINERS`, which gives the owner that many folders and lists, 84% of them lists, as the creator's account has.
- **Performance:** the perf suite runs once at 50,000 albums with today's 1,620 folders and lists, and once with 10,000. The numbers go into the performance report. Anything too slow gets its own issue.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `collection-hierarchy`: folders and lists are limited to 10,000.

## Impact

- **`packages/domain`:** `maxContainers`.
- **`tooling`:** `scaledWorkload` and `WORKLOAD_CONTAINERS`.
- **Docs:** TS-18 and TS-31, the performance report and the README.
