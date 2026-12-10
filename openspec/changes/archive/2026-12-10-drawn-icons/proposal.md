# Proposal

Linear: TON-332 (Feature). Implements FR-01.20. Design: DS-19, DS-27. Done when folders and lists show 120 icons drawn for Tonaris, and every icon given before is still there, redrawn.

## Why

Folder icons come from a free icon pack. 23 of its general pictures stand for every genre, so a collection kept by subgenre runs out of them quickly. The creator asked for our own, which address music genres "with nuance and dedication", and prefers many creative icons to one exact icon per genre.

## What Changes

- **120 icons drawn for Tonaris,** in the line style the creator chose from three: instruments, places, creatures and things that music is about.
- **The 23 icons given before keep their names** and are redrawn, so nothing is converted or dropped.
- **Agents may set any of the 120** with `set_icon`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `collection-hierarchy`: the set is Tonaris's own, and names in it are never removed.

## Impact

- **`packages/domain`:** `containerIcons`.
- **`packages/db`:** a migration that widens the CHECK on `containers.icon`.
- **`apps/api`:** the OpenAPI document; `set_icon`'s description, which no longer lists every name.
- **`apps/web`:** `container-drawings.ts` (new) and `container-glyphs.tsx`.
- **Docs:** FR-01.20, DS-19, DS-27, the tech spec and the sync protocol.
- **Help:** `organize/colors-icons-descriptions` changes with the picker (TON-333). Every picture that shows the demo collection's sidebar is taken again.
