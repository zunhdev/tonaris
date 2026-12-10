# Design

## Context

`containers.icon` holds one of `containerIcons`, checked by Postgres, the mutation and the sync data's schema. The web app mapped each to a Lucide glyph.

## Decisions

### 1. Earlier names stay

The set grows from 23 names to 120 and loses none. The creator allowed dropping the icons already given. Keeping the names costs nothing, as each drawing has a counterpart in the new set, so the migration only widens the CHECK and no folder changes.

### 2. Names say what is drawn

`skull`, not `death-metal`. Which genres an icon suits is the picker's guide (TON-333), kept in the web app, so the guide can change without touching anyone's folders.

### 3. Drawings are data

`container-drawings.ts` holds each drawing as a few parts: a filled body, lines, solid details. `container-glyphs.tsx` makes them into Lucide icons with `createLucideIcon`, so they take the size, stroke and 25% fill the folder and list glyphs do, and nothing that shows an icon changes. A record by name makes the compiler ask for a drawing for every icon.

## Risks / Trade-offs

- **[Tabs left open from before]** → They check the data they receive strictly, so one stops syncing when a folder elsewhere gets a new icon, until it is reloaded. Nothing is lost: the browser's kept copy is already dropped when the data's shape changes.
- **[Other API clients]** → They may now receive a name they don't know. The sync protocol says to show the folder or list glyph for one.
- **[Size]** → The drawings add 11 KB gzipped to the app.
