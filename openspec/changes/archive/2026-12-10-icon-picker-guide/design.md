# Design

## Context

Icon… opens a dialog with None and 23 icons in a grid (DS-27). Icons are set on a computer only.

## Decisions

### 1. A guide of genres, in the web app

`icon-guide.ts` lists about 150 genres, moods and decades. Each has a name, other words for it, in Russian too, its shelf and the icons that suit it, the best first. It ships with the app: nothing is stored, sent or asked of a server. Names are folded with the domain's `searchKey`, as search folds them.

### 2. A folder's name in its place

`guideFor` reads the name, then the folders above it. "Death" alone says little; inside "Metal" it is death metal. Everyday words, such as "power" or "cool", count only as a whole name, unless the folder sits on their shelf. A folder the guide doesn't know takes its parent's suggestions. One with no music in its name or above it gets none, and the picker starts at All icons.

### 3. Neighbors differ

Icons the neighbors or the parent folder have move to the end of the suggestions, marked "Used by {name}". They stay available: two folders may share an icon.

### 4. Keys follow the screen

Suggestions are three to a row and the rest eleven, so ↑ and ↓ move to the nearest icon on the next row by where it is drawn, not by counting. The search field has the focus on opening. Enter there takes the first icon only when something found was typed, so Enter on an untouched picker changes nothing.

## Risks / Trade-offs

- **[A wrong guess]** → A suggestion is one click to ignore: the search field has the focus and the shelves are below.
- **[Genres the guide lacks]** → Search says nothing was found and keeps the folder's suggestions. Adding a row to the guide fixes one.
- **[Size]** → The guide adds 7 KB gzipped. Reading it takes 2 ms once, and a search about 0.1 ms.

## Not built

The mocks also showed choosing icons for a whole genre at once, and an offer while naming a folder. The creator chose this one first.
