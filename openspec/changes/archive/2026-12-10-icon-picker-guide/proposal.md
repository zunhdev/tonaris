# Proposal

Linear: TON-333 (Feature). Implements FR-01.20. Design: DS-27. Done when choosing an icon for a folder called "Death" inside "Metal" offers a skull before anything is typed, and typing "Death metal" anywhere finds it too.

## Why

TON-332 makes 120 icons. Under headings such as "Places and nature" they say nothing about genres, and scanning all of them for every folder is slow. The creator asked for a subtle guide to which icons suit a subgenre, and chose this one from three working mocks.

## What Changes

- **The picker suggests** up to six icons from the folder's or list's name and the folders it is in. Icons its neighbors have come last and say so.
- **Typing searches** genres, moods, decades and what the icons draw.
- **Browsing is by genre,** starting at the folder's own, with All icons as a choice.
- **The foot says** what the icon pointed at suits.
- **No icon** replaces None, and shows only when there is an icon to take away.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `collection-hierarchy`: the icon picker suggests, searches and is browsed by genre.

## Impact

- **`apps/web`:** `icon-guide.ts` (new) and the picker in `container-icon.tsx`.
- **Docs:** FR-01.20, DS-27 and the tech spec.
- **Help:** `organize/colors-icons-descriptions` (its steps and "None"), and the picture `organize-icon-picker`.
