## RENAMED Requirements

- FROM: `### Requirement: Folders and lists are limited to 2,000`
- TO: `### Requirement: Folders and lists are limited to 10,000`

## MODIFIED Requirements

### Requirement: Folders and lists are limited to 10,000
An account SHALL hold at most 10,000 folders and lists, counting those in Trash until they are permanently removed (FR-15.4, TS-18; raised from 2,000 on 9 December 2026). At the limit, only a new folder or list SHALL be rejected, with a clear reason; existing ones SHALL stay fully usable.

#### Scenario: Creating past the limit
- **WHEN** an account holds 10,000 folders and lists, some of them in Trash, and the owner creates another
- **THEN** it is rejected as over the limit, and renaming or moving existing ones still works
