# Tonaris — Design spec

| | |
| --- | --- |
| Status | Draft v0.1 |
| Updated | 20 October 2026 |
| Source of truth for behavior | [Product requirements](product-requirements.md), iteration 6 |
| Companion | [Tech spec](tech-spec.md) |
| Decisions log | [Section 17](#17-design-decisions-log) |

This spec defines how Tonaris looks, reads, and behaves on screen: visual system, components, navigation, screens, interaction details, copy, and accessibility. Product behavior and permissions live in the PRD. Mechanisms such as sync protocol, storage, and auth flows live in the tech spec.

## How to read this document

- **IDs.** Each design decision is `DS-NN`. IDs are stable: they are never renumbered or reused. Numbers are grouped by section, with gaps left for additions.
- **Traceability.** Each decision cites the PRD rules it implements (`FR-`, `X-`, `Q-`). Linear issues and OpenSpec changes reference DS IDs alongside FR IDs, for example "Implements FR-01.16 via DS-56".
- **No restating.** PRD rules are cited, not repeated. If this spec and the PRD disagree, the PRD wins, and this spec gets fixed.
- **Open (design)** marks a choice that needs the creator's input. Section 17 logs every such question and its decision.
- **Shared state names.** The save states (*pending*, *confirmed*, *failed*, *conflict*, *unconfirmed*) and connection states (*connected*, *reconnecting*, *offline*) are a contract with the tech spec. Use these exact names in code, copy keys, and tests.

---

## 1. Principles

**DS-01 Local data answers first.** Every interaction reads from and writes to the client's local collection data immediately. The network works in the background. Navigation, sorting, grouping, and search never wait on a request after the initial load. *(Q-01, FR-09.3)*

**DS-02 Quiet success, loud trouble.** Confirmed saves are silent. Pending saves become visible only after a short delay. Failures and conflicts are prominent, specific, and actionable, and they never disappear on their own. *(FR-09.3, FR-13.1–FR-13.3)*

**DS-03 Keyboard first, pointer complete.** Every action is reachable by shortcut or the command palette. Every drag has a keyboard path. Every hover-only affordance has a focus equivalent. *(Q-02)*

**DS-04 Dense, calm, content-forward.** The chrome is neutral and low-contrast; artwork is the main source of color. Text is about 13px, controls are compact, and every element earns its place. *(Q-10)*

**DS-05 Undo where recoverable, confirm where required.** Actions that land in Trash and are not required to be confirmed use an undo toast. Actions the PRD marks as *confirmed* use the standard confirmation dialog (DS-28). Irreversible account-level actions add typed confirmation. *(X-07, FR-01.11)*

**DS-06 Honest status.** The interface never implies success, privacy, or availability it cannot vouch for. It names who can see things, what will happen, and what is still unconfirmed. *(FR-13.3, FR-07.14, FR-06.8)*

**DS-07 One system, two surfaces.** Desktop is the full workspace. Mobile web is a browsing surface built from the same components, with edit chrome left out rather than shown disabled. *(Section 2.2, X-04)*

---

## 2. Foundations: tokens and theming

**DS-10 Token architecture.** There are three token layers, defined as CSS variables through Tailwind v4 `@theme`:

1. **Primitives:** OKLCH color ramps, a size scale, and durations.
2. **Semantic tokens:** `bg.*`, `fg.*`, `border.*`, `accent.*`, `status.*`, `focus`.
3. **Component tokens**, used only where a component needs its own value.

Components consume semantic tokens only, never primitives. *(Q-10)*

**DS-11 Dark-only v1, light-ready.**
- The root element carries `data-theme="dark"` and `color-scheme: dark`.
- A future light theme only remaps the semantic layer. No component changes.
- No theme switcher ships in v1.
- Artwork and status colors are tested against dark surfaces only for now.

*(Q-10)*

**DS-12 Color.** The neutral ramp is cool-tinted at hue ≈ 265 with chroma ≤ 0.012. These were starting values, tuned in implementation against the contrast targets in DS-14; the tuned values below are the ones in `packages/ui/src/styles/tokens.css` (18 October 2026), with the neutrals as tinted in TON-167 (below the table).

| Semantic token | Value (OKLCH) | Use |
| --- | --- | --- |
| `bg.app` | 0.16 0.021 274 | Window background, sidebar |
| `bg.panel` | 0.19 0.023 274 | Main content, inspector |
| `bg.raised` | 0.22 0.026 274 | Popovers, menus, dialogs, palette |
| `bg.hover` | 0.24 0.028 274 | Row and item hover, a card under the pointer |
| `bg.selected` | 0.28 0.05 276 | Selected row (tinted toward accent) |
| `bg.frosted` | 0.22 0.026 274 / 94% | Menus, popovers, the palette, tooltips and toasts, under a background blur (DS-16, TON-168) |
| `bg.field` | 1 0 0 / 5% | A text field's fill, a veil that shows on every surface (DS-20, TON-168) |
| `bg.on-artwork` | 0.14 0.02 274 / 75% | A release label's ground on a cover (DS-22) |
| `border.subtle` | 0.26 0.026 274 | Dividers, row separators |
| `border.strong` | 0.53 0.03 274 | Inputs, focused containers (raised from 0.32 to reach 3:1, DS-14) |
| `border.artwork` | 1 0 0 / 11% | The light edge inside every cover (DS-23) |
| `fg.primary` | 0.955 0.008 274 | Titles, primary text |
| `fg.secondary` | 0.77 0.02 274 | Artist, metadata |
| `fg.tertiary` | 0.65 0.026 274 | Hints, timestamps, placeholders |
| `fg.disabled` | 0.47 0.024 274 | Disabled controls only |
| `fg.on-accent` | 0.98 0 0 | Labels on `accent.fill` (primary buttons) |
| `fg.on-artwork` | 0.98 0 0 | A release label's words on `bg.on-artwork` |
| `folder.red` … `folder.pink` | 0.70 0.16 25 · 0.75 0.15 55 · 0.81 0.14 85 · 0.75 0.14 150 · 0.75 0.11 195 · 0.71 0.13 250 · 0.71 0.15 295 · 0.73 0.15 350 | Folder and list colors (DS-27, TON-175): red, orange, amber, green, teal, blue, violet, pink; each 3:1 on every surface and on a selected row |
| `accent.solid` | 0.66 0.17 275 | Focus ring (`focus`), selection marks |
| `accent.fill` | 0.54 0.17 275 | Primary button backgrounds; dark enough for `fg.on-accent` labels at 4.5:1 |
| `accent.soft` | 0.66 0.17 275 / 12% | Accent backgrounds, live-update flash |
| `status.success` | 0.72 0.15 155 | Confirmed outcomes in reports |
| `status.warning` | 0.80 0.14 80 | Conflicts, reconnecting, pending-approval notices |
| `status.danger` | 0.66 0.19 25 | Failures, destructive actions |
| `status.info` | 0.72 0.11 240 | Neutral notices |

- The accent hue is a cool violet-indigo (decided 17 October 2026).
- No service brand colors appear anywhere: services are named in text (DS-19).

*As built in TON-167* (the creator picked variant 1B from a mock of their own list, 7 November 2026, finding the app "a tad dry"): **the neutrals lean toward the accent.**
- Surfaces, borders and text moved from hue 265 at chroma 0.004–0.01 to hue 274 at about three times that, 0.008–0.03, so the app reads as dark indigo rather than graphite. Lightness rose by 0.005–0.01 to keep each step apart.
- `bg.selected` grew to 0.28 0.05 276, so a selected row still stands out from `bg.hover`.
- `fg.on-accent`, the accent and the status colors are unchanged. Every DS-14 pair still passes.
- New tokens for covers: `border.artwork`, and `bg.on-artwork` with `fg.on-artwork` for release labels. The token test checks the label at 4.5:1 with its ground over a white cover, the worst case.

**DS-13 Typography.**
- **Font.** Inter Variable, self-hosted woff2. Fallback stack: `Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Noto Sans", sans-serif`. The system fallback renders saved text in scripts Inter doesn't cover, such as CJK. *(Section 2.3)*
- **Numerals.** `font-variant-numeric: tabular-nums` for years, counts, dates, and expiry countdowns.
- **Bidirectional text.** Saved user text is rendered with `dir="auto"`.

| Token | Size / line-height | Weight | Use |
| --- | --- | --- | --- |
| `text.micro` | 11 / 16 | 500 | Badges, key hints, group counts |
| `text.small` | 12 / 16 | 400–500 | Secondary metadata, table headers |
| `text.base` | 13 / 20 | 400–500 | Default UI text, rows, menus |
| `text.control` | 14 / 20 | 400 | Form controls; 16 on mobile to prevent iOS zoom. Named `text.input` until 13 November 2026: Tailwind read `text-input` as the `input` color (TON-101) |
| `text.title` | 15 / 22 | 600 | Section titles, dialog titles |
| `text.brand` | 17 / 24 | 600, −0.01em | The wordmark's name in the sidebar and on guest pages (TON-114) |
| `text.page` | 20 / 28 | 600 | Full-page messages, such as "Not available" (the desktop header's name moved to `text.base` in TON-107) |
| `text.display` | 28 / 34 | 600 | Guest page title, empty-state headline |

*As built in TON-136* (from the creator's manual testing; the creator chose the sizes, 31 October 2026): **phones get a step larger** (below 768 px, DS-110's breakpoint): `text.micro` 12/16, `text.small` 13/18, `text.base` 15/22, `text.title` 17/24, `text.brand` 19/26, `text.page` 22/30, `text.display` 30/36. Inputs stay 16 px there. Desktop keeps the table above. The tokens are redefined in a media query (`tokens.css`), so every class that names them follows.

*As built in TON-155:* **the landing page's sizes** (DS-120), larger than the app's and used only there. The two headings are fluid, from phone to desktop width, so the phone step above doesn't apply to them.

| Token | Size / line height (px) | Weight | Use |
| --- | --- | --- | --- |
| `text.hero` | 42–80 / 1.0, −0.045em | 600 | The landing page's title |
| `text.headline` | 30–48 / 1.08, −0.035em | 600 | Its section headings |
| `text.lead` | 18 / 28 | 400 | Its introductions under headings; card titles at 600 |
| `text.body` | 15 / 24 | 400 | Its running text |

**DS-14 Contrast targets.** Contrast is checked by an automated token test (`packages/ui/src/styles/tokens.test.ts`). It reads `tokens.css`, converts OKLCH to sRGB, blends translucent tokens over their background, and fails naming each pair below its minimum. It checks `fg.primary`, `fg.secondary` and `fg.tertiary` at 4.5:1; `border.strong`, `focus` and every `status.*` at 3:1; and `fg.on-accent` on `accent.fill` at 4.5:1, all against the four surfaces below.

| Element | Minimum ratio | Against |
| --- | --- | --- |
| All informational text, including `fg.tertiary` | 4.5:1 | its actual background (`bg.app`, `bg.panel`, `bg.raised`, `bg.hover`) |
| UI component boundaries (input borders, focus ring) and status icons | 3:1 | adjacent colors |
| `fg.disabled` | exempt | — |

*(Q-02)*

*As built in TON-168* (the creator chose filled fields, variant 4A, over a variant that kept 3:1, 7 November 2026): **an input's border reaches 3:1 under the pointer, not at rest.** At rest a field's edge is `border.subtle`, about 1.2:1; fields are told apart by their `bg.field` fill, their label and their place. The token test still checks `border.strong` at 3:1, and adds:
- text in a field (`fg.primary`, `fg.tertiary`) on its veil over `bg.panel`, `bg.raised` and `bg.app`, at 4.5:1;
- text on a frosted layer (`fg.primary`, `fg.secondary`, `fg.tertiary`) over a white cover, at 4.5:1.

**DS-15 Spacing, sizing, radius.**
- **Spacing:** 4px base, using the scale 0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- **Control heights:** 24 for inline chips and key hints, 28 for the default (toolbar buttons, menu items, sidebar items), 32 for form inputs and dialog buttons.
- **Rows:** desktop album rows are 36px; mobile rows are 56px.
- **Touch targets** are at least 44×44px on mobile.
- *As built in TON-218:* a dialog's text buttons are 32px through its surface (`dialogSurfaceClass`), small and icon buttons keeping theirs. Below 768px, segmented controls are 44px tall, a switch has a 44px target around it, and a dialog's and a toast's close buttons and a toast's actions are 44px.
- **Radius:** 4 for chips, artwork, and checkboxes; 6 for buttons and inputs; 8 for popovers, menus, and cards; 12 for dialogs, sheets, and the palette.

**DS-16 Elevation.**
- Surfaces separate by lightness step plus a 1px border.
- Shadows appear only on floating layers (popover, menu, dialog, palette, toast), as a single soft shadow at `0 8px 24px oklch(0 0 0 / 40%)` plus a 1px `border.subtle` ring.
- Nothing else in the main layout casts a shadow.
- *As built in TON-168* (the creator picked variant 2A, 7 November 2026): **menus, popovers, the palette, tooltips and toasts are frosted:** `bg.frosted` (`bg.raised` at 94%) under a 24px background blur at 150% saturation, so what's behind shows as a soft tint. 94% is the most see-through value at which every text color keeps 4.5:1 over a white cover; without blur support it is nearly solid. Dialogs and sheets stay solid over their scrim.
- *As built in TON-167* (the creator picked variant 3B, 7 November 2026): **covers are the one exception.** A cover in a card, on a guest page's grid, or in the album panel casts `shadow-artwork`: `0 1px 2px` and `0 6px 16px`, both at 35% black. Rows' small covers don't.

**DS-17 Motion.**

| Duration | Use |
| --- | --- |
| 100ms | hover, press, toggles |
| 120ms | page switch: the new page fades in below its header (TON-140) |
| 150ms | popovers, menus, tooltips, row insert and fade |
| 200ms | dialogs, sheets, inspector slide |
| 1,200ms | live-update highlight fade (DS-82) |

- Easing is `cubic-bezier(0.2, 0, 0, 1)` for enter and `cubic-bezier(0.4, 0, 1, 1)` for exit.
- Reordering lists never animates more than 150ms.
- Under `prefers-reduced-motion: reduce`, movement and scale transitions become opacity-only or instant, and the live-update highlight becomes a static 1.2s tint.
- *As built in TON-140* (from the creator's manual testing, 31 October 2026): **a page switch fades the new page in.**
  - What is below the header goes from transparent to opaque over 120ms, opacity only, with the enter easing. The old page goes at once: no crossfade, so nothing waits.
  - The sidebar, the page header, the Settings and Admin tabs and the offline banner stay still (`data-page-chrome`).
  - A change that keeps the path, such as opening an album, isn't a switch.
  - Back, forward and reduced motion show the page at once. For back and forward, that keeps a fade from following Safari's own swipe-back.
  - Built with Web Animations on the router's `onRendered`, before the page paints (`page-fade.ts`), not the View Transitions API.
- *As built in TON-159* (from the creator's manual testing, 4 November 2026): **the album inspector slides.**
  - It slides in from the right over 200ms with the enter easing, and out with the exit easing. On a phone, the album sheet slides up and down.
  - The view narrows at once as it opens, and widens at once as it closes, while the inspector slides out over it, inert.
  - Switching albums in it doesn't move it. Reduced motion fades it instead. Back, forward, and an inspector already open as the page loads show it at once.
  - Built with Web Animations, before the inspector paints (`inspector-slide.ts`).

*(Q-02)*

**DS-18 Layers (z-index).** base 0 · sticky headers 10 · sidebar resize handle 20 · dropdowns, popovers, and context menus 40 · inspector overlay (narrow screens) and sheets 50 · dialogs 60 · command palette 70 · toasts 80 · tooltips 90.
- *As built in TON-67:* a dropdown opened from inside a dialog takes the dialog's layer (`DropdownMenuContent inDialog`). Its portal comes after the dialog's, so it stacks above.

**DS-19 Iconography.**
- **Lucide** at 16px with a 1.5 stroke; 14px inside dense rows and chips. It is consistent, tree-shakable, and matches the shadcn defaults.
- **Services are named in plain text**: "Spotify", "Apple Music", "Qobuz", "Tidal", "YouTube Music". No logos, badges or brand colors (decided 19 October 2026, [G1 terms review](spikes/2026-10-19-g1-terms-review.md); Tidal added 20 October 2026, [Tidal spike](spikes/2026-10-20-g1-tidal.md); YouTube Music 31 October 2026, TON-131): Spotify forbids pairing its brand with others', Apple allows only its own badge artwork, Qobuz's logo needs its consent, and Tidal's marks belong to its developer program, which Tonaris doesn't use. No provider-sourced content needs attribution (G1).
- Release types are written as text, not icons.
- **Folder and list icons are our own drawings** (DS-27, TON-332), in `container-drawings.ts`; everything else stays Lucide. To draw another:
  - Use Lucide's 24 grid, its 1.5 stroke and its round caps and joins, with a little room at the edges.
  - The body is outlined and filled with the folder's color at 25%. Lines inside it say what it is, and small details, such as eyes, are solid.
  - Draw a creature, a place or a thing as well as an instrument. Name what is drawn, not a genre.
  - Check it at 14 and 16 px beside the others. Round parts on a box read as a face or an appliance, and boxes (decks, radios, amps) blur together.
  - Add its name to `containerIcons` with a migration, its words to `container-glyphs.tsx`, and the genres it suits to `icon-guide.ts`. A name is never renamed or removed, only redrawn, as folders keep it.
- **Branding:** a text wordmark, "Tonaris" in Inter semibold. The favicon and app icon are a "T" mark on the accent color.
  - *As built in TON-114* (temporary): a record sliding out of its sleeve. TON-154 replaced it.
  - *As built in TON-154* (the creator chose it from three rounds of variants, 1 November 2026): **the mark is a disc on a compact CD player,** flat and in one color, in `packages/ui`'s `Logo`.
    - **The shapes,** on a 22.5 × 16 grid: a 16-unit square body with 2.5-unit corners, and the disc, as tall as the body, in front of it, overhanging its right side by 6.5. A 1.75-unit gap follows the disc's edge through the body. The disc's hole shows the player's spindle.
    - **The wordmark** is the mark beside "Tonaris", sized by its height: 16 px beside `text.brand` in the sidebar and on guest pages, 22 px beside `text.page` above the sign-in card.
    - **The favicon** (`apps/web/public/favicon.svg`) is the mark in `fg.primary`'s color on a rounded `accent.fill` square, a little right of centre, since the body's straight edge weighs more than the round disc. PNGs at 32 px, 180 px (iOS, square), 192 px and 512 px, and a 512 px maskable icon with the mark in the safe zone, come from `apps/web/scripts/render-icons.mjs`.
    - **Changing it** means new shapes in `logo.tsx`, `favicon.svg` and `icon-maskable.svg`, then running the script.

---

## 3. Components

**DS-20 Base layer.**
- Use the shadcn CLI v4 **TanStack Start template with Base UI primitives**. Components are copied in and restyled to DS-10 to DS-19.
- Never introduce an unstyled third-party component without wrapping it in the system.
- Supporting libraries:
  - **Base UI's Dialog, with a combobox and listbox of our own,** for the command palette. cmdk was named first, but it filters and orders results itself, and doesn't virtualize, so "Show all" could render thousands of rows (changed in TON-61);
  - **Base UI's Toast** for toasts. Sonner was named first, but it injects its stylesheet as a `<style>` element without the CSP nonce, which TS-101 blocks (changed in TON-31);
  - **TanStack Virtual** for long collections;
  - **dnd-kit** for drag-and-drop (it has a keyboard sensor);
  - **the browser's own date picker** for date fields: an off-screen `type="date"` input that "Pick a date" opens with `showPicker()` (DS-26). react-day-picker was named first; TON-50 built the date field on the browser's picker instead (*corrected in TON-224*).

*(Q-10, Q-02)*

| Need | Base component | Tonaris adjustments |
| --- | --- | --- |
| Actions | Button, Toggle, ToggleGroup | Sizes 24/28/32; variants: primary, secondary, ghost, danger |
| Text entry | Input, Textarea | Inline-edit variant with no border until hover or focus. *As built in TON-168:* filled with `bg.field` and edged in `border.subtle`, `border.strong` on hover (DS-14); Select shares the look |
| Choices | Select, Combobox, Checkbox, RadioGroup, Switch | Combobox supports multi-select chips |
| Overlays | Popover, DropdownMenu, ContextMenu, Tooltip | Menus at 28px rows with shortcut hints (`Kbd`) |
| Dialogs | Dialog, AlertDialog | The standard confirmation dialog (DS-28) is built on AlertDialog |
| Mobile overlays | Drawer / Sheet (bottom) | Service chooser, view options, album detail on mobile |
| Feedback | Toast, Skeleton, Progress, Badge | See DS-80 to DS-84 |
| Navigation | ScrollArea, Tabs, Separator | Tabs in Settings and Admin only |
| Palette | Dialog + combobox/listbox (`CommandDialog`) | See DS-75 |

**DS-21 Album row.** This is the desktop list item: 36px high and virtualized. Columns, in order:

1. selection checkbox (editing mode, DS-44);
2. drag handle (editing mode with manual sort only);
3. 28px artwork;
4. title;
5. artist credit (`fg.secondary`);
6. chronology year (tabular, DS-24);
7. release type in text (`fg.tertiary`; hidden when grouped by type);
8. the services the album has links for, by name in `fg.tertiary`, comma-separated and truncated with an ellipsis (DS-19);
9. a trailing save-state slot (DS-80).

On hover or focus a trailing "Open" button appears; it opens the service chooser (DS-25). Columns collapse from the right as the width shrinks: type, then services. *(FR-05, FR-06.5, FR-09.3)*

*As built in TON-34:*
- **Columns:** artwork with the title, artist, year, type and status.
- **Narrowing:** the type collapses below 640 px of view width.
- **Later columns:**
  - the checkbox (TON-37); *came with TON-231 (DS-50):* in Editing mode, inside the title cell before the artwork, last in the DOM so the cell's name starts with the title;
  - the drag handle (TON-36);
  - the services, and the Open button (M4).
- **The year** shows the original year, or a live recording range ("1978–1982").
- **Save states:** the status cell holds the save-state marker. The row is `aria-busy` while saving, and highlighted when changed elsewhere (DS-80, DS-82, DS-83).

*As built in TON-47:*
- **Services:** after the type, "Spotify, Tidal" in `fg.tertiary`, truncated, in the services' order. The column shows from 760 px of view width and the type from 640 px, so the services collapse first.

*As built in TON-105* (decided with the creator, 30 October 2026): **each service name is a link** to that service, opening where the account's link setting says (DS-94). Its name is "Open '{title}' in Spotify", and it underlines on hover.

*As built in TON-125* (from the creator's manual testing, 31 October 2026): **the service names read as links.** Each is `fg.secondary`, one step brighter than the column was, and underlined at rest in `fg.tertiary` at 50%. A ↗ follows it. On hover it takes the link colour (`accent.solid`) and a solid underline. Names are spaced 10 px apart, without the comma. They stay out of the focus order, as before.
- **Pointer only,** like the Open button: it takes no focus, so the grid's focus and the inspector stay put. A click opens the service, not the inspector.
- **From the keyboard,** `O` opens the chooser.
- **Open:** an icon button in the status cell, beside the save marker, for albums with links. It shows on the row's hover or focus, and always on touch screens. It is pointer-only; `O` is its keyboard path. Its name is "Open '{title}' in…".

*As built in TON-35:*
- **The year** follows DS-24, in a 7 rem column to fit "rec. 1978–1982".
- **Grouped by release type,** the type column is hidden.
- **Order:** the view's sort (DS-49), with DS-44's first-time default of chronological ascending.

*As built in TON-36:*
- **The drag handle** shows under Manual sort only, on the row's hover or keyboard focus. It sits in the gutter left of the row, not in a column, so the grid's shape stays the same.
  - Decided with the creator on 23 October 2026: handles show in Viewing mode until TON-37, which shows them only in Editing (DS-45).
  - It is pointer only and hidden from assistive technology. ⌥↑ and ⌥↓ do the same from the keyboard (DS-03).
- **Folder and root rows** have the same handle (DS-41).

*As built in TON-37:*
- **Drag handles show in Editing mode only,** under Manual sort. In Viewing mode, ⌥↑ and ⌥↓ still rearrange.
- **In Editing mode, the title, artist and year cells edit inline:**
  - **Opening:** Enter on the cell, or a double-click. F2 opens the title from either mode, switching to Editing first.
  - **The year** edits what the cell shows: the original year; an album's recording year or range, live or not (TON-326), "1978–1982" with any dash; or, for a live album without one, the release year it falls back to.
  - **Saving:** Enter or leaving the field saves, as one `album.update` from the replaced values (TS-21). Escape discards.
  - **Refusals** stay in the field, under the cell, and nothing is sent:
    - "Give the album a title.";
    - "Give the album an artist.";
    - "Give the album its recording year or its release year." for any album since TON-326, when either year meets FR-02.6 (the album form's words since TON-219: both word the domain's rule through `albumProblemText`);
    - "Enter the year as four digits, such as 1986.";
    - "The recording period ends before it starts."
  - **Offline,** cells don't open (DS-81).
  - **Cards** aren't edited inline; the inspector will edit them (TON-38).

**DS-22 Album card.** This is the grid item. A square artwork tile (160–200px, responsive columns) sits over the title and artist, each truncated to one line, then the year. Save state appears as a corner badge. *(FR-05)*

*As built in TON-34:*
- **Sizes:** cards are at least 160 px wide, 16 px apart, and fill the row. They are about 200 px or less from 360 px of view width up.
- **Virtualized by rows of cards.**
- **Each card is a grid cell,** named by its title, artist and year. The save-state badge sits on the artwork's top-right corner.

*As built in TON-281* (decided with the creator, 16 November 2026): **on a phone, cards are at least 150 px wide, 16 px in from each side,** so a 360 or 375 px screen fits two a row; before, 160 px and 24 px left a 375 px screen one 327 px card a row. Folder cards (DS-41) are sized the same way. Computers keep 160 px and 24 px.

*As built in TON-35:* the year follows DS-24, as in rows. Grouped, each group's header is a row of its own above its cards (DS-43).

*As built in TON-105* (decided with the creator, 30 October 2026): **a line under the year** names the services the album has links for, "Spotify · Apple Music", in `text.small` `fg.tertiary`, truncated. Each name is a link, as in DS-21's services column. Every card keeps the line, empty without links, so the grid's rows stay one height (88 px of text under the tile).

*As built in TON-125:* the card's service names take DS-21's link style, underlined with a ↗, spaced apart without the " · ".

*As built in TON-106* (decided with the creator, 30 October 2026): **the window sets a card's size, not the inspector.** Cards fill the row and resize with the window. The inspector beside the grid leaves fewer cards a row at the same size, with a gap of less than a card at the right. Before, the cards were resized to fill the narrower row.

*As built in TON-167* (the creator picked variants 5A, 6A and 7A from a mock of their own list, 7 November 2026):
- **The open album shows.** The card of the album the inspector shows has a 2 px `accent.solid` ring 3 px off its cover, and its title on `accent.fill` in `fg.on-accent`, reaching 6 px past both ends of each line while its text stays in line with the other cards'. *As built in TON-286:* the 6 px are a shadow in the accent, since Safari didn't repeat the pulled-back margin on a title's second line. Opening another album moves both; closing the inspector clears them.
- **A hovering pointer raises the card.** A `bg.hover` surface with an 8 px radius shows behind the cover and text, 8 px outside the card (half the gap, so neighbours never overlap), over 100 ms (DS-17). It takes no clicks, so the service links still open their service. It shows only where the pointer can hover (`@media (hover: hover)`): a tap on a phone leaves nothing behind. Guest pages' cards open nothing, so they have none.
- **A label names what isn't a studio album.** On the cover's top-left corner (the save state has the top-right): "EP", "Single" or "Compilation" for those types, "Live" for a live album, both for a live one, as in "Compilation · Live". Albums and unknown types get none. Unlike FR-05.9's groups, where a live compilation sits under Live alone, the label says both. `text.micro`, semibold, upper-cased with 0.05em tracking, `fg.on-artwork` on `bg.on-artwork` with a small background blur, 4 px radius. It is hidden from assistive technology; the same words follow the year in the card's name instead, so the name still starts with the title. Guest pages' grids show it too.

*As built in TON-280* (the creator picked variants 2H and 11 from a mock of their own lists, 16 November 2026), replacing one line each for the title and artist and TON-105's fixed 88 px of text:
- **Long names get a second line.** The title takes up to two lines. The artist takes two when the title fits on one, and one otherwise. Words still cut end in an ellipsis and show whole in a tooltip under a pointer (DS-20).
- **The year and links share the card's last line,** "1995 · Spotify ↗", at the bottom of the card wherever the words above end.
- **Each row is as tall as its fullest card.** A row where every title and artist fits on one line is a title line shorter (20 px, 22 on a phone); otherwise the row keeps the line, and its short cards get a gap above their links, so the links line up within the row. Whether a name fits is worked out from its width in the card's font, so the virtualized grid knows every row's height before drawing it.
- **Links that don't fit wait behind "+N".** The links that fit whole show, in the services' order, then "+N" in `text.small` medium on `bg.raised`, which opens the "Open in…" chooser (DS-25) with every service. Like the links, it takes no focus.
- **Guest pages' cards follow** with CSS alone (DS-72): the title and artist on up to two lines each, and the year and links at the bottom of each card, in line across a row of the grid.

*As built in TON-284* (decided with the creator, 16 November 2026), replacing TON-280's bottom line: **the year and links follow right after the artist,** in the workspace and on guest pages. Rows keep TON-280's heights, so on a short card in a taller row the spare room falls below the links, into the gap between rows. At the card's bottom they had sat 20 px below their artist but 16 px above the next row's cover, and on these borderless cards read as its caption. In a row, the links now shift by one line at most.

*As built in TON-322:* in Editing mode under Manual, a card drags itself among the cards, and onto a list in the tree (DS-49).

**DS-23 Artwork.**
- A fixed-aspect box with lazy loading, `decoding="async"`, a `sizes`/`srcset` where the source allows it, and a 150ms fade-in.
- **Fallback tile:** a neutral surface with the first letter of the title and a hue derived from a hash of the title, desaturated to stay calm. The same tile is used when artwork is missing, still loading, or fails to load. A failed load is never shown as an error. *(FR-03.4)*
- **Alt text:** decorative (`alt=""`) in rows and cards, where the title is adjacent; "Cover of {title}" in the inspector and on guest album sheets.

*As built in TON-34:*
- **The tile:**
  - the title's first grapheme, upper-cased;
  - its hue is a 32-bit FNV-1a hash of the title, modulo 360;
  - its colors are a calm, low-chroma OKLCH ground (L 0.33, C 0.04) with the letter at L 0.86;
  - a blank title gets a neutral tile.
- **Images** load lazily, fade in over 150 ms once loaded, and on error leave the tile.
- **Albums carry no artwork yet** (capture, M3), so every album shows its tile.

*As built in TON-48:*
- **Artwork shows through the API's image proxy** (TS-103), in rows, cards and the inspector, once the server has signed the album's URL. The browser never contacts the artwork's host.
- **The inspector names it "Cover of {title}";** rows and cards keep it decorative.
- **A failed load removes the image and keeps the tile.** Replaced artwork loads afresh.

*As built in TON-110:*
- **The tile's letter skips leading punctuation and spaces:** "...And Justice for All" shows "A", and "(What's the Story) Morning Glory?" shows "W". Symbols and emoji still count, so "÷" shows "÷". A title made only of punctuation shows its first mark.

*As built in TON-126:*
- **On a server-rendered page,** such as a shared link's, the tile is neutral (`bg.raised`, the letter in `fg.secondary`) until the page is live, then takes its hue.

*As built in TON-159:*
- **Artwork the browser already has shows at once,** without the fade: a row's or card's, shown again in the inspector, is there as the inspector opens. Artwork still loading fades in as before.
- **The inspector's artwork loads eagerly,** since it is always in view.

*As built in TON-167* (the creator picked variant 3B, 7 November 2026):
- **Every cover has a faint light edge inside it,** a 1 px inset ring in `border.artwork`, so a dark cover keeps its outline on the dark theme. It is a layer above the image, since an inset shadow on the box would paint under it, and the letter tile has it too.
- **Covers in cards, on guest pages' grids and in the album panel cast a soft shadow** (DS-16's exception). Rows, the search palette and Find artwork's choices have the edge only.

**DS-24 Chronology display.** *(FR-05.5, FR-05.6, FR-02.8)*

| Case | Display |
| --- | --- |
| No recording year, not live | Original release year, e.g. `1994` |
| Recording year known, live or not (TON-326) | Year or full range, e.g. `1978–1982`, with a small `rec.` prefix in `fg.tertiary` |
| Live, recording year unknown | Release year with a fallback marker, e.g. `1979 ·` plus a "release-year fallback" glyph; tooltip and accessible label: "Recording year unknown — sorted by release year" |

A reissue's release date never appears in the year column. Tonaris saves albums, not editions (FR-02.12).

*As built in TON-35:*
- **`rec.`** is `text.small` in `fg.tertiary`, before the year or range.
- **The fallback marker** is "·" and a calendar-clock glyph in `fg.tertiary`, after the release year.
  - Its tooltip says "Recording year unknown — sorted by release year".
  - So does visually hidden text, so the year cell reads "1979 · Recording year unknown — sorted by release year" to assistive technology.
- **An unknown year** shows "—" and sorts last in both directions. Saved albums always have a year (FR-02.6), so only damaged data shows it.

**DS-25 Service-link chooser.** "Open in…" lists only the services that have a link, each by name in plain text ("Open in Spotify"), with no logos (DS-19).
- **Desktop:** a popover anchored to the Open button or invoked with `O`. The first item is focused, and Enter opens it.
- **Mobile:** a bottom sheet.
- **No preselection** and no remembered choice. *(FR-06.5)*
- **Single link:** the popover still appears, with one item. This keeps the explicit choice consistent.
- **Failure:** if neither the app nor the web destination can open, an inline message replaces the item list (DS-107). *(FR-06.6)*
- *As built in TON-131:* "Open in YouTube Music" comes after Tidal. YouTube Music has no desktop app, so its item opens the page in a new tab whatever the link setting.

*As built in TON-47:*
- **The popover** reads "Open in…", with the album's title under it. Each linked service has "Open in Spotify", which opens its page in a new tab and closes the popover, and "App" beside it ("Open in the Spotify app"), which opens the desktop app (TS-43).
- **After App:** if the page keeps the focus for 2 s, the list gives way to "If the Spotify app didn't open, it may not be installed on this computer.", with **Open Spotify on the web** and **Back**. The popover closes as soon as the app takes the focus.
- **The bottom sheet,** on narrow screens, has full-width "Open in Spotify" links to the canonical URLs, which the services' apps take when installed. It has no App choice.
- **It opens from** a row's Open button, and `O` (DS-78), anchored to what has the focus. An album without links has no Open button, and `O` says "'{title}' has no links to open."
- **Cards** have no Open button yet; `O` works on them. *TON-105:* cards and rows name their services as links (DS-21, DS-22).

*As built in TON-104* (decided with the creator, 30 October 2026): **the account's link setting** (FR-06.6, DS-94).
- **Each "Open in Spotify"** opens where the setting says: the canonical page in a new tab, with no referrer, or the service's app. That holds in the popover and in the bottom sheet.
- **One link per service:** the App choice beside it and the 2 s "may not be installed" message are gone.
- **Shared and guest pages:** they had an Open popover with the same choices until TON-127. Now each album shows its services as links instead, and a signed-in viewer's follow the setting (DS-72). Guests have no setting, so theirs open the pages (*corrected in TON-224*).

**DS-26 Field editors (custom fields).** One editor per type, used in the inspector and the manual-entry form. *(FR-03.6, FR-03.7, FR-03.10)*

| Type | Editor | Empty state |
| --- | --- | --- |
| Text | Inline single-line input that expands to multi-line on Shift+Enter | `Empty` placeholder |
| Number | Numeric input, any valid number, no locale grouping on entry | `Empty` |
| Date | Text input accepting `YYYY-MM-DD`, plus a calendar popover | `Empty` |
| Yes/no | Three-state segmented control: `Yes · No · —`, where `—` means applied-empty | `—` selected |
| Single choice | Select including a "Clear" item | `Empty` |
| Multiple choice | Combobox with chips, no repeats | `Empty` |

- Applied fields always render a row in the inspector, even when empty.
- Unused fields are absent. They are added through the "+ Add field" menu and removed with the row's × button (FR-03.8).
- Invalid input keeps the editor open with an inline error, and the value is not saved (X-05).

*As built in TON-50:*
- **Text, number and date** save on Enter or when left; Escape discards. Text grows a line with each Shift+Enter. The date's "Pick a date" button opens the browser's own calendar.
- **The reasons:**
  - "Enter a number, such as 4.5.";
  - "Enter a date as YYYY-MM-DD, such as 2026-10-28.";
  - "Text can be at most 2,000 characters.";
  - "Choose one of the field's options." and "Choose each option once."
- **Yes/no, single and multiple choice** save as chosen.
  - The single choice's first item reads "Empty" when empty, else "Clear".
  - The multiple choice shows its chips in the field's option order, each with "Remove {option}", and an "Add option" select of the rest.
- **Viewing mode** shows "Empty", `—` for an empty yes/no, Yes or No, and options by label, comma-separated.

**DS-27 Tree navigation.**
- The sidebar tree follows the ARIA `tree` pattern with roving tabindex. ←/→ collapses and expands, ↑/↓ moves, and Enter opens. Type-ahead jumps to an item by name.
- Folders show a disclosure chevron. Lists show an album count in `fg.tertiary`.
- Shared containers carry a small sharing glyph (DS-31). *Built in TON-227; see DS-31.*
- Drop targets highlight with `accent.soft` during drags (DS-49).
- Expansion state is per device and is not synced.

*As built in TON-33:*
- **One flat tree.** One ARIA tree labelled "Collection" holds the folders and lists, then Unsorted, Shared with me and Trash. Each item carries its level, position and set size, rather than nested groups.
- **Items are links,** so Enter and a click open the view, and a view can open in a new tab.
- **Order.** Siblings come in creation order, DS-44's fallback, until manual order (TON-36).
- **Selection and focus.** The current view's item is selected, and its folders are expanded. There is one tab stop.
- **Keys:**
  - ↑ and ↓ move, and Home and End jump;
  - → expands a folder or enters it, and ← collapses it or goes to its parent;
  - Enter opens.
- **The chevron** is for the pointer only.
- **Type-ahead** waits 700 ms between letters, ignoring case and accents.

*As built in TON-36:*
- **Order:** each level follows its folder's arrangement, and the top level the root's (TS-16). Unarranged items are in creation order.
- **Dragging:** a folder or list in the tree can be dragged onto a folder, or onto Collection above the tree, to move it (DS-49). A press that moves less than 6 px is still a click.
- **Drop targets** highlight with `accent.soft`. Only places that can take the item accept it: not the item itself, anything under it, a list, or where it is already, and nothing while offline.
  - Letters that are shortcuts act as shortcuts instead (DS-78; decided with the creator on 22 October 2026).
  - Names starting with one are reached with the arrows, or ⌘K search once it exists.
- **Counts:** lists and Unsorted show their album count, which screen readers hear as "Doom 2 albums".
- **Save states:** each folder or list shows its save-state marker, is `aria-busy` while saving, and is highlighted when changed elsewhere (DS-80, DS-82, DS-83).
- **Expansion** is kept in `localStorage`, per account.
- **Creating and renaming** happen in an inline editor in the tree:
  - **F2** renames the focused folder or list;
  - **N** and **⇧N** make a list or a folder inside the focused folder, the current view's, or the root;
  - **Enter** saves, **Escape** cancels, and leaving the field saves a name or cancels a blank one;
  - **A refused name** (blank, over 200 characters, or taken among its siblings) keeps the editor open with the domain's reason, and nothing is sent.

*As built in TON-117* (the creator chose this, 30 October 2026): **each folder and list has a ⋯ menu.**
- **The ⋯** shows at the row's right on hover, in place of a list's count, and stays while its menu is open. Like the chevron, it is for the pointer: the row stays one link in the tree.
- **From the keyboard,** Shift+F10 or the Menu key opens the same menu on the focused row. The keyboard reference lists Shift+F10 under "Moving around". Escape closes it and gives the focus back to the row.
- **The menu,** "Actions for {name}", holds Rename (F2), Move to… (M), Share… (⇧S), then Delete… (⌫) in danger text. Each item shows its key and runs that key's command on the row: the name's editor, the move dialog, the sharing dialog, or deletion as DS-50 has it. Edits switch to Editing mode first (DS-45).
- **Offline,** the menu starts with "You're offline", and its items are disabled (DS-81).
- **The view's header,** in Editing mode, has **Rename** beside Delete. It opens the sidebar's editor for the folder or list on view, showing the sidebar if it was hidden. Offline, it is disabled.
- Collection, Unsorted, Shared with me, Trash and the other places have no menu.

*As built in TON-120* (the creator chose this, 31 October 2026): **the ⋯ menu makes new lists and folders.** It starts with New list (N) and New folder (⇧N), then a separator. A folder's makes them inside it; a list's makes them beside it, in its folder or at the top level. That is where N and ⇧N make them from that row, so the items show those keys. The name's editor opens in the tree as N opens it, switching to Editing first; offline, the items are disabled.

*As built in TON-121* (a bug from the creator's manual testing, 31 October 2026): **a folder that holds the current view can be closed.** The view's folders open when the view opens, or when it moves, not again on every expand or collapse. Closing a folder that holds the view, by its chevron or ←, selects that folder: its view opens, as the selection moves up in Finder and VS Code.

*Fixed in TON-300* (from the creator's manual testing, 18 November 2026): **the current view's item scrolls into sight.** A list opened from search had its folders opened and was selected, but in a long tree it stayed far outside the part on screen, with its ⋯ menu. Now, when the view opens or moves, the sidebar scrolls to its item if it is out of sight: to the middle when hidden, just enough when cut at an edge. One in sight stays put, so a click on a row never moves the tree. The focus stays where it was.

*Fixed in TON-302* (from the creator's manual testing, 19 November 2026): **a drag lights the folder under the pointer.** A dragged list sometimes lit a folder rows away from the pointer: drop targets were found by where each was measured as the drag began, so rows that moved during the drag were looked for where they had been. Now the target is whatever is under the pointer at that moment. The overlay with the dragged item's name stays where the pointer took hold of the row, even when the tree scrolls between the press and the drag's start.
  - *The cause in Safari (TON-303):* a drag held near the tree's top or bottom edge scrolls it, and dnd-kit did that by fractions of a pixel every 5 ms. Safari rounded each step where the page keeps the tree's position but not where it paints the tree, so the two drifted tens of pixels apart: drags and plain hovering hit rows above the one under the pointer, until the next scroll by hand. The app now scrolls the list under a drag itself: in the top or bottom fifth, faster nearer the edge, only the way the pointer has moved, once a frame and by whole pixels, which Safari keeps in step.

*(FR-01.1, FR-01.3, Q-02)*

*As built in TON-169* (the creator picked variant 11A from TON-166's mock, 7 November 2026): **guide lines.** Under every level above a row's own, a 1px `border.subtle` line runs where that level's chevron sits (11 px, then every 12 px), from the row's top edge, over the 1px gap between rows, to its bottom, so an open folder's branch reads as one down to its last child. The rename and new-name editors draw them too. Phones have no tree.

*As built in TON-175* (the creator picked variants 10C and 16A from TON-166's mock, and colors for lists too, 7 November 2026): **folder and list colors** (FR-01.19).
- **The palette:** red, orange, amber, green, teal, blue, violet, pink (`folder.*`, DS-12), or none. A fixed set, not a picker, keeps the tree calm and every color legible on the dark theme.
- **Inheritance:** a folder or list without its own color shows the nearest folder's above it. In a share, inheritance stops at the shared root, since what is above it isn't shared.
- **Where it shows:** the icon of the folder or list, in its color and filled with it at 25%, in the tree, folder rows and cards (DS-41), and shared and guest folders; and the album panel's list chips (DS-46).
- **Where it's set:** the ⋯ menu's **Color** submenu, between Share… and Delete…, with None first and a swatch for each, the folder's or list's own checked; and ⌘K's **Color…** (DS-75), a dialog listing the same, which closes on a choice. Either switches to Editing first (DS-45); the menu's waits offline like its other items (DS-81). Agents set it with MCP's `set_color`.

*As built in TON-306* (the creator's idea, approved from a to-scale mock of their genre folders, 19 November 2026): **folder and list icons** (FR-01.20).
- **The set** (TON-332 redrew and widened it, below): 23 icons in the picker's order: horns, skull, guitar, drum, microphone, boombox, waveform, saxophone, cocktail, piano, violin, masks, campfire, pine, wheat, moon, sparkles, star, heart, clapperboard, gamepad, record, headphones; or none. Each names what is drawn, not a genre, so one serves several. Each stays distinct from the rest at 14 px: the mock showed box shapes (turntable, cassette, radio), two guitars, and piano with keyboard blurring together, so the set keeps one of each. Lucide has no saxophone or violin, so those two are drawn on its 24 grid with its round caps and joins.
- **Not inherited:** the icon replaces the glyph of its own folder or list only. An inherited one would draw every list under Metal as horns, so folders and lists would no longer differ; the chevron and the count still tell them apart where an icon shows.
- **Where it shows:** in place of the folder or list glyph, in its color and with the same 25% fill, in the tree, folder rows and cards (DS-41), search (DS-75), and shared and guest folders.
- **Where it's set:** the ⋯ menu's **Icon…**, after Color, and ⌘K's **Icon…** (DS-75) open one picker, which TON-333 rebuilt (below). Either switches to Editing first (DS-45). Agents set it with MCP's `set_icon`.

*As built in TON-332* (the creator chose this line style from three, 10 December 2026): **120 icons drawn for Tonaris.**
- **The set:** six kinds: instruments, on stage and on the dance floor, sound and gear, characters and creatures, places and nature, and things and symbols. It is wide on purpose: the creator prefers many creative icons to one exact icon per genre. DS-19 says how to draw another.
- **Earlier icons:** the 23 of TON-306 keep their names and are redrawn, so no folder loses its icon.

*As built in TON-333* (the creator chose it from three working mocks, 10 December 2026): **the picker suggests an icon from the folder's own name.**
- **Why:** a wide set under general headings says nothing about genres, and scanning it for every folder is slow.
- **The guide** (`icon-guide.ts`) is about 150 genres, moods and decades, each with other words for it, in Russian too, and the icons that suit it, the best first.
- **The dialog,** 480 px wide and as high for any search:
  - **A search field,** focused: "Try a genre, a mood or a thing".
  - **"Suggested for {genre}",** from the name and the folders above it, so "Death" inside "Metal" is death metal. Up to six tiles, three to a row, each an icon at 24 px with its name. Icons a neighbor or its own folder has come last, with "Used by {name}". A name that says nothing about music has no suggestions.
  - **A menu to browse by genre,** starting at the folder's own: 13 shelves of up to three rows of 11 icons, or All icons by kind, where it starts without suggestions.
  - **The foot** names the icon under the pointer or focus, else the one it has, and up to four genres it suits. **No icon** takes the icon away, and shows only when there is one.
- **Searching** shows what suits the genre typed, then Related: the icons of its close relatives. A thing, such as "skull", finds its drawings, under "Matches for “skull”". Misspellings count. A miss says so in one line and keeps the folder's own suggestions.
- **Keys:** ↓ goes from the field to the icons, where the arrow keys, Home and End follow what is on screen; ↑ from the first row goes back. Enter in the field takes the first icon found. A choice closes the dialog.

**DS-28 Standard confirmation dialog.** Built on AlertDialog. It is used for every *confirmed* operation (X-07). *(X-07, FR-07.14)*

1. **Title:** the verb and target, e.g. "Delete folder 'Metal'?"
2. **Scope block:** a bulleted summary with counts; long lists are expandable.
3. **Consequences block:** what stays (albums remain in other lists or Unsorted), sharing effects through `SharingImpact` (DS-69), and recoverability ("Recoverable from Trash for 30 days" or "This can't be undone").
4. **Buttons:** Cancel (default focus for irreversible actions) and a primary button naming the action and scope, e.g. "Move 1 folder and 6 lists to Trash". The primary button uses the danger variant when the action is irreversible.

Typed confirmation is reserved for account deletion (DS-97).

*As built in TON-53:* `ConfirmDialog` takes a title, scope lines, consequence lines, an action label and what to do on confirming. Cancel has the focus; the action uses the danger variant; Escape cancels. Removing a used option and deleting a field use it (DS-60).

**DS-29 Other Tonaris components.**

| Component | Purpose | Rules |
| --- | --- | --- |
| `Breadcrumbs` | Location path in the view header | Shared content shows only accessible ancestors, starting at the shared root with "Shared by {name}" (FR-12.3, FR-01.3) |
| `EmptyState` | Empty views | Icon, one-sentence explanation, one primary action (DS-105) |
| `SyncIndicator` | Global save and connection status | DS-81 |
| `SaveStateMarker` | Per-item pending, failed, conflict, or unconfirmed | DS-80 |
| `ConflictView` | Current vs attempted values | DS-80 |
| `BatchOutcomeReport` | Multi-item results | DS-84 |
| `SharingDialog` | Invitations, link, access list | DS-65 |
| `SharingImpact` | Effective-sharing preview | DS-69 |
| `UsageMeter` | Album capacity | DS-98 |
| `KeyHint` / `Kbd` | Shortcut hints in menus and tooltips | macOS ⌘ glyphs; Ctrl on other platforms (`platformKeys`, as built in TON-218, also in `aria-keyshortcuts`) |
| `UndoToast` | Reversible actions | DS-50 |

---

## 4. Information architecture and navigation

**DS-30 Desktop shell.** A three-pane, Linear-style layout:

```
┌───────────────┬──────────────────────────────────────────┬────────────────────┐
│ Account ▾  ⌘K │ Metal › Doom            [View] [Share] … │ (Album inspector)  │
│ + Add album   │──────────────────────────────────────────│  artwork           │
│               │  ▣ Title  (2010 remaster)  Artist  1994  │  title / artist    │
│ COLLECTION    │  ▣ Title                   Artist  1996  │  chronology        │
│ ▸ Metal       │  ▣ …                                     │  links             │
│   ▸ Doom      │                                          │  fields            │
│   ≡ Favorites │                                          │  lists             │
│ ≡ To listen   │                                          │                    │
│ Unsorted   12 │                                          │                    │
│ SHARED WITH ME│                                          │                    │
│ ▸ Anna        │                                          │                    │
│ Invitations 1 │                                          │                    │
│ Trash      3  │                                          │                    │
│ ● Saving…     │                                          │                    │
└───────────────┴──────────────────────────────────────────┴────────────────────┘
```

| Pane | Width | Behavior |
| --- | --- | --- |
| Sidebar | 240px (resizable 200–360) | Collapsible with `[` |
| Main view | flexible | — |
| Inspector | 380px | Opens on demand (DS-46). Below 1100px wide it overlays the main view instead of splitting. |

*As built in TON-33:*
- **Resizing.** The sidebar's right edge is a window splitter. Drag it, or focus it and use ← and → (16 px a step), Home and End.
- **Hiding.** A button in the sidebar's header hides it, as `[` does. "Show sidebar" in the view's header brings it back. Hiding the sidebar also hides the SyncIndicator, and problems still raise toasts.
- **Kept per device:** the width and whether the sidebar is hidden.
- **The view's header** shows the breadcrumbs (DS-29), then the view's name as its heading.

*As built in TON-38:*
- **The inspector** takes a third column, 380 px wide, when the window is at least 1100 px. Below that, it is a panel over the view's right edge, with the floating shadow. It is a landmark named "Album".

*(FR-01.3, FR-12.2)*

*As built in TON-107* (decided with the creator, 30 October 2026): **the header's name is the breadcrumbs' size.** It is 13 px (`text.base`) in medium weight and `fg.primary`, after the `fg.secondary` crumbs, as in Linear: "Collection › Metal › Thrash › **Metallica**". Before, it was 20 px `text.page`. This holds in every desktop header: folders, lists, Unsorted, Trash, Shared with me, Settings and Admin. The phone's top bar keeps `text.title` (DS-110).

*As built in TON-209* (DRIFT-025): **a tight header shortens every crumb, and drops none.** Each crumb keeps at least its first letter and an ellipsis, with its `›` after it: "Co… › Best of … › **Мумий Тролль, В…**". Before, a crumb could shrink to nothing and leave its `›` alone, as with a 200-character folder name beside an open album panel in Edit mode.

*As built in TON-124* (from the creator's manual testing, 31 October 2026): **the inspector is resizable,** as the sidebar is. Its left edge is a window splitter, "Resize album panel": drag it, or focus it and use ← (wider) and → (narrower), 16 px a step, and Home and End. The width runs from 320 to 560 px, 380 by default, and is kept per device. It applies beside the view and over it alike. The sidebar and the inspector share the splitter component.

**DS-31 Sidebar contents, top to bottom.** *(FR-01.9, FR-01.12, FR-07.6, FR-07.13, FR-11.6, FR-12.2)*

1. **Account menu:** display name or email, Settings, Admin (creator only; since TON-74), keyboard shortcuts, Sign out.
2. **Search**, labelled with ⌘K.
3. **+ Add album.**
4. **Collection:** the root's folders and lists in the owner's root order.
5. **Unsorted**, with count.
6. **Shared with me:** references grouped under each owner's display name. Invitation-based and link-saved references show distinct glyphs.
   - *TON-295:* **People** follows Shared with me (and what it holds), with lucide's Contact icon, opening `/people` (DS-121). A person's page selects it too.
7. **Invitations**, visible only when pending invitations exist, with a badge.
8. **Trash**, with count.
9. **Footer:** the SyncIndicator.

Shared containers in the user's own collection carry a sharing glyph: people, link, or both. Inherited sharing uses a dimmer glyph variant.

*As built in TON-227 (decided by the creator, 14 November 2026):* **the glyph** follows the name in the tree, in folder rows and on folder cards: lucide's Users for an invitation pending or accepted, Link2 for a link that is on, or both, 14 px in `fg.tertiary`. Shared only through folders above, it shows the kinds of all of them at half strength. Its words are its tooltip and are read after the name: ", shared by link", ", shared with people", ", shared with people and by link", with " through a folder above" when inherited. `GET /v1/sharing` lists what the person shares themselves; the app reads it when a glyph first shows, after each change in the sharing dialog, and when the window is shown again, and works out the inherited ones from the tree, so moves change them at once. In a share the person edits, nothing of the owner's sharing shows.

*As built in TON-169* (the creator picked variant 12B from TON-166's mock, 7 November 2026): **the account menu shows a round avatar** before the name: the name's first letter (the email's until there is a name), white, on `oklch(0.52 0.12 h)`, where h is the FNV-1a hash of the name modulo 360, as a cover's letter tile takes its hue (DS-23). 0.52 is the lightest at which the white letter keeps 4.5:1 at every hue (4.68:1 at the weakest, teal). 22 px in the sidebar; on a phone, 26 px in the top bar's Account button, in place of the person icon. It is decorative: the name is beside it, or in the button's name. Its letter is generated content (`::before`), not text, so the button's visible label still matches its name, "Account: …". *TON-296:* h is the person's chosen hue when they picked one (DS-93), and the avatar also shows before owners' names in Shared with me's groups (20 px), the Invitations inbox's rows (32 px) and their notices, the "Shared by" pill (16 px, DS-70) and guest pages (20 px), and before people in the sharing dialog (DS-65) and People (DS-121).

*As built in TON-33:*
- **Collection** is a heading link to the root, with a "+" menu: New list (N) and New folder (⇧N). Offline, the menu is disabled with "You're offline" (DS-81).
- **Below the folders and lists,** the tree shows Unsorted with its count, then Shared with me and Trash, as placeholders until M7 and M5.
- **Invitations** waits for sharing (M7).
- **Approvals** (TON-83) shows, with its count, only while AI clients' requests wait for approval, after Invitations (DS-86).
- **The account menu** has Keyboard shortcuts, which opens the reference (DS-78).

*As built in TON-35:*
- **The tree follows each level's sort** (decided with the creator on 23 October 2026): a folder's contents in the order its view is sorted, and the top level in the root's. "The owner's root order" is the root's presentation, so the tree and the view beside it always agree. In manual order, the default, both show the arrangement.
- **The account menu's "Connections"** became **Settings**, which opens Settings → Preferences (DS-92).

*As built in TON-38:*
- **+ Add album** opens the manual entry form (DS-47) until capture arrives (M3), switching to Editing first. Offline, it is disabled with "You're offline" (DS-81).

*As built in TON-66:* **Invitations** is a tree place between Shared with me and Trash, with an envelope icon and the pending count ("2 pending invitations" to screen readers). It shows only while invitations are pending. Another account's invitation can't reach this client's stream, so the count is read on load, when the window regains focus, every minute, and after an answer.

*As built in TON-119* (from the creator's manual testing, 31 October 2026): **the wordmark at the top goes to Collection.** The logo and name are one link to `/c`, named "Tonaris, go to Collection", with the rows' hover and focus ring. The sign-in page's and guest pages' wordmarks stay text.

*As built in TON-120* (the creator chose this, 31 October 2026): **the "+" beside Collection makes new lists and folders at the top level,** whatever is focused or on view. N and ⇧N still make them where the focus or the view is (DS-78), so the menu's items no longer show those keys. A folder's or list's own ⋯ menu makes them in place (DS-27).

*As built in TON-130* (from the creator's manual testing; the creator chose the layout, 31 October 2026): **Shared with me opens in the tree** to the folders and lists shared with the person.
- **Shared with me** has a chevron while something is shared, and starts open. Its open or closed state is kept on the device, like a folder's.
- **Each shared folder or list sits directly under it,** by name, those that can't be opened last, with the owner's display name after it in `fg.tertiary` ("Metal · Denis"). There are no owner rows.
- **A shared folder opens** to its folders and lists, in the person's own sort for that folder (DS-70), as their own folders do. While open, it follows its owner's saves.
- **A click opens the shared view** (DS-70), and the tree marks it. Opening a shared view opens Shared with me and the shared folders above it.
- **The keyboard works as in the rest of the tree.** ← from a shared folder or list at the top goes to Shared with me, and closing a folder, or Shared with me, that holds the view opens its view (TON-121).
- **One that can't be opened** is dimmed and reads "No longer available", with its owner. It opens the shared view's "Not available".
- Shared rows have no ⋯ menu and can't be dragged.

*As built in TON-144* (FR-11.15): **the account menu has Feedback and ideas,** with a speech-bubble icon, before Terms of use, when the web app is configured with a board (`FEEDBACK_URL`, `FEEDBACK_CALLBACK_URL`). It opens the feedback board at `feedback.tonaris.app` in a new tab, through the board's sign-in for Tonaris, so the member arrives signed in. The phone's account menu has it too (DS-110).

**DS-32 Route map.** These are conceptual paths; final paths are decided in the tech spec. *(Section 2.2)*

| Path | Screen |
| --- | --- |
| `/` | Redirects to the last visited collection view, or `/c`; signed out, to `/welcome` (TON-155) |
| `/welcome` | The landing page (DS-120, SSR) |
| `/c` | Collection root |
| `/f/:folderId`, `/l/:listId` | Folder or list. Owners and signed-in viewers with access use the same paths; access is checked server-side. |
| `/unsorted`, `/trash` | Unsorted, Trash (Trash is desktop only) |
| `/a/:albumId` | Album deep link. Opens the inspector over the last view, or a standalone page when entered directly. |
| `/shared` | Shared with me index |
| `/people`, `/people/:personId` | People and a person's page (DS-121, TON-295) |
| `/invitations`, `/invitations/:id` | Sharing invitations inbox and detail (landing from email) |
| `/s/:linkToken` (+ `/f/:id`, `/l/:id` below it) | Guest and link-shared view (SSR) |
| `/settings/{profile,account,preferences,fields,connections,data}` | Settings |
| `/admin/admissions` | Creator admin |
| `/approvals/:id` | MCP approval |
| `/oauth/consent` | MCP connection consent |
| `/sign-in`, `/sign-in/verify` | Sign-in; the email link lands on `/sign-in/verify` with the code (TS-70) |
| `/join/:admissionToken` | Admission landing |
| `/help/recovery` | Lost-email help |
| `/help`, `/help/:section/:page` | Help's home and pages (DS-122, TON-307); `?hl=` marks the words searched for |
| `/help/search?q=` | Help's search results (DS-122, TON-314) |

Presentation choices are not in the URL; they are personal synced preferences (FR-11.8). Selection and the open inspector may be reflected in the URL for deep-linking (`?album=:id`).

*As built in TON-33:*
- **The routes so far:** `/`, `/c`, `/f/$folderId`, `/l/$listId`, `/unsorted`, `/trash` and `/shared`. The others come with their issues: `/a/…` (TON-38), `/invitations` and `/s/…` (M7), and the rest of Settings, `/admin`, `/join` and `/help` (M8).
- **`/`** runs in the browser. It opens the collection view last visited on the device, per account, or `/c`.
- **The wrong kind.** A folder's path given a list's ID leads to the list's path, and the other way round.
- **A missing folder or list** reads "This folder or list isn't available.", with "Go to your collection".
- **Page titles** are "{name} · Tonaris".
- **TON-35 adds `/settings/preferences`.** G then S goes there, the first settings page built in DS-92's order.
- **TON-38 adds the inspector and `/a/$albumId`:**
  - **`?album={id}`** opens the inspector on any workspace view; a value that isn't an ID is dropped.
  - **`/a/$albumId`** shows the album's details on a page of its own, titled with its name, with View and Edit. A missing album reads "This album isn't available.", with "Go to your collection".
  - **Links inside the app** open the inspector over the current view, not the page.

*As built in TON-155:* **signed out, `/` leads to the landing page** (the creator decided, 1 November 2026).
- **On the server:** a `GET /` without a session cookie (`__Secure-tonaris.session_token`, or `tonaris.session_token` where cookies aren't secure) is answered with a `302` to `/welcome`, keeping any query, with `cache-control: no-store`. A first visit, a crawler and a link preview get the rendered page. Only the cookie's name is read; the API still decides who is signed in.
- **In the browser:** the workspace sends a signed-out `/` to `/welcome` rather than `/sign-in`, which covers a stale cookie and links to `/` inside the app. Every other signed-out path still goes to `/sign-in` with its redirect.
- **Signed in,** `/` opens the last view as before.

*Fixed in TON-157* (from the creator's manual testing, 2 November 2026): **a new page opens at its top.** The router remembers each scroll area's offset by its place on the page. It copied an offset onto whatever sat in that place on the next page, and a route whose ID changed kept its scroll area as it was. So a list opened from far down a folder opened far down. The same went for a folder opened from the root, a list from another list, Unsorted, Trash, Settings from Preferences to Custom fields, a phone's Mine and Shared, a list's description, and another album in the album panel. Now a page's own scroll areas start at the top on a new page, and Back and Forward still return them to where they were. The sidebar and a section's tabs stay where they are, and the album panel shows each album from its top.

---

## 5. Collection views

**DS-40 Layouts.**
- Lists and Unsorted offer **Rows** (default) and **Grid**. Folders and the root always use rows.
- The layout choice is saved with the view's other personal presentation choices.
- Both layouts ship in v1 and are built together from the start (decided 17 October 2026).

*As built in TON-34:*
- **The switch:** a Rows | Grid control in the header of lists and Unsorted.
- **Kept per view on the device** (decided with the creator on 22 October 2026), until TON-35's View options make it a synced preference.
- **Folders and the root** show rows only.
- **A grid for every layout.** Each is a virtualized ARIA grid that states its full row count (and, for cards, its column count), with a hidden header row for rows.
- **Keyboard:**
  - focus moves cell by cell with the arrows;
  - J and K go to the next and previous row;
  - Home and End go to the row's ends, and ⌘Home and ⌘End to the grid's;
  - Page Up and Page Down move by a page.
- **Measured:** at 5,000 albums, both layouts scroll at the display's rate (120 Hz on the test Mac), with no frame over 17 ms.

*As built in TON-35:*
- **The layout is chosen in View options** (DS-49) and saved with the view's other choices to the account, so it follows the person to every device. The header switch is gone.
- **Layouts kept on the device move to the account.** The first time the workspace loads, each list or Unsorted kept as Grid on the device since TON-34 is saved as Grid, unless it chose a layout meanwhile. Then the device forgets them.

*As built in TON-174* (the creator picked variant 13C from TON-166's mock, and Grid as the default, 7 November 2026): **folders and the root offer Rows and Grid too,** in their View options, kept per view like a list's. Their own account default, `folderLayout`, starts at Grid, so folders open as cards for everyone, existing accounts included, until they pick Rows. "Save as my default" in a folder's View options saves it, and Settings → Preferences has it under Folders and Collection. Folders still have no grouping. The cards are DS-41's.

*(FR-05.2)*

**DS-41 Folder and root rows.** Each row shows the container icon (folder or list), name, a description excerpt (`fg.tertiary`, one line), the item count (albums for lists, children for folders), and a sharing glyph. When sorted by creation date, a date column appears. *(FR-01.3, FR-03.5, FR-05.1)*

*As built in TON-34:*
- **The cells:**
  - the name cell, a link with the icon, name and save-state marker;
  - the contents cell: "2 albums", or "3 folders and lists".
- **Enter** opens the folder or list from either cell.
- **Later:** descriptions (M4) and sharing glyphs (M7). *(The glyphs came with TON-227: after the name, DS-31.)*

*As built in TON-54:*
- **Rows:** a description's first line follows the name in `fg.tertiary`, truncated. The name takes at most 60% of the cell, and the link is described by it (`aria-describedby`).
- **Under a folder's or list's header:**
  - **Viewing mode:** the description, its line breaks kept, scrolling past about four lines.
  - **Editing mode:** a borderless text box with the placeholder "Add a description". Enter or leaving it saves; Shift+Enter adds a line; Escape reverts; emptied, it clears. Over 2,000 characters it stays, with "Descriptions can be at most 2,000 characters."

*As built in TON-292* (Viewing 2, Editing 1 and Markdown M2 on the comparison page, picked by the creator, 17 November 2026): **a description takes simple Markdown, reads in three lines, and is written in a panel.** This replaces TON-54's description under the header.
- **Markdown:** `**bold**`, `*italic*` or `_italic_`, bulleted lists (lines starting "- ", "* " or "+ "), numbered lists ("1. " to "999. "), and links to http and https addresses, as `[text](https://…)` or bare. Other text shows as written, its line breaks kept, and a backslash keeps a mark as text. Links open in a new tab and send no referrer. A folder's rows show the first line without its marks.
- **Reading:** at the top of the albums, or of the folders and lists, scrolling away with them; at most 672 px wide. Its first three lines show, fading out, and "More" shows the rest in place, "Less" folds it. An empty list or folder shows it above its empty sentence. Pages shared with the person and guest pages show it the same way.
- **Writing:** in Editing mode, Description joins Rename in the header, as an icon named in its tooltip: with its word, the header left the name no room beside a panel or in a share the person edits. A click on the description opens it too. It opens a panel where the album panel opens, as wide and resizable, headed "Description" and the folder's or list's name. Under Bold (⌘B), Italic (⌘I), Link, Bulleted list and Numbered list, a text box takes the panel's height, with "Add a description" when empty; Enter adds a line. A count reads "{n} / 2,000", amber past 1,800 and red past 2,000. The description under the header follows the typing.
- **Saving:** Done, ⌘↵, Esc, Close and leaving Editing mode save it; emptied, it clears. Over 2,000 characters the panel stays open with "Descriptions can be at most 2,000 characters.", and so does Editing mode. Another page, or an album opening in its place, closes it and saves. Opening it closes the album panel.

*As built in TON-35:*
- **Order:** the view's sort (DS-42), the same as the tree's.
- **Created:** sorted by creation date, a Created column between the name and the contents shows each one's date, in the browser's medium date style ("Oct 23, 2026"). The date comes from the folder's or list's UUIDv7 ID, made when it was created (TS-10).

*As built in TON-184:* **on a phone, a row is one cell of two lines,** the count and description under the name (DS-110).

*As built in TON-174* (the creator picked variant 13C from TON-166's mock, 7 November 2026): **cards.** In Grid, a folder's or the root's folders and lists are cards, sized and walked as album cards are (DS-22, DS-40): at least 160 px, 16 px apart, a virtualized ARIA grid, the arrows moving card by card, Enter opening, ⌥↑ and ⌥↓ rearranging under Manual. Each card is a link with:
- **a fan of its first three covers:** a list's first albums in its person's presentation of it (sort, grouping and manual order); a subfolder's, the first found in its folders and lists, top to bottom in its own order (decided with the creator). The first is in front at the bottom left, 88% of the card, each behind it 6% up and to the right and dimmer (75%, then 50% brightness), so the fan fills the card; one or two are centred the same way. *As built in TON-178:* the creator found the first fan, 76% covers 12% apart, "too heavy for eyes" and asked to halve the step while keeping the covers behind visible; the covers grew to keep the fan's outline (7 November 2026). Covers have their edge and shadow (DS-23). An empty list or folder shows its icon on a `bg.raised` tile;
- **its name and what it holds,** "9 albums" or "3 folders and lists", in `text.small` `fg.tertiary`;
- the raised surface under a hovering pointer (DS-22), the save state on the fan's top-right corner, and DS-82's highlight.

There's no description excerpt or Created column on cards; Rows keeps them.

*As built in TON-283* (variant 8 from TON-280's mock, which the creator had picked, 16 November 2026): **a long name takes a second line.** A folder's or list's name takes up to two lines beside its icon, which stays level with the first line; a name still cut ends in an ellipsis and shows whole in a tooltip under a pointer. The count follows right under the name, in line with it, and the sharing glyph (DS-27) moves after the count, where a cut name can't take it along. The count follows the name rather than the card's bottom: on these borderless cards a line at the bottom of a short card sat nearer the next row's cover than its own name, and read as that cover's caption (decided with the creator, 16 November 2026). As with album cards (DS-22), a row is a title line taller only when one of its names takes two lines. Guest pages' folder cards (DS-72) follow with CSS alone.

*As built in TON-285* (variant 8B, the creator's idea, 16 November 2026): **the icon sits in the name's first line,** and a second line starts at the card's left edge, as the count does, with the sharing glyph after it. Every line of words lines up with the cover, as album cards' do, and the second line gains the icon's 22 px. Guest folder cards follow. *As built in TON-175:* the card's name follows its icon, colored as in the tree (DS-27). Shared folders (DS-70) show the same cards in their viewer's presentation, and guest pages (DS-72) in the visit's, with a Rows | Grid control for folders that starts at Grid; the fan there is drawn by classes alone, as the CSP refuses style attributes on server-rendered pages.

*As built in TON-322:* in Editing mode under Manual, a card drags itself among the cards, and onto a folder in the tree to move there (DS-49).

**DS-42 Lists and folders under each sort** *(handoff FR-05.1)*:
- **Name and creation-date sorts:** folders first, then lists, each sorted by the selected key and direction. This is the filesystem convention and keeps hierarchy scannable.
- **Manual sort:** one mixed sequence in the person's arrangement.

*As built in TON-35:*
- **Albums:**
  - **Year** uses FR-05.5's chronological year.
  - **Name** sorts by title, ignoring case and accents (the domain's `searchKey`), ties by artist.
  - **Ties** then go by title, then ID, ascending in either direction, so the order never shifts.
- **Folders and lists:** Name sorts by name, ignoring case and accents. Created sorts by when each was made, as its UUIDv7 ID holds.

**DS-43 Group sequence and headers** *(handoff FR-05.7)*:
- Sequence: **Album → EP → Single → Live → Compilation → Unclassified.** Core studio work comes first, by length, and unknowns last (Single added in TON-164).
- Sticky 28px headers show the group name and count (`text.small`, `fg.secondary`).
- Empty groups are hidden.
- Groups can be collapsed per session; collapse state is not synced.

*As built in TON-35:*
- **Each header is a grid row** with one cell spanning the columns. The cell holds a button with a chevron, the group's name and its count ("Live 2", read as "Live 2 albums"), and `aria-expanded`. Enter or Space collapses or expands the group.
- **Sticky:** the header of the group in view stays at the top as the view scrolls, on the panel's surface. The others scroll with their groups.
- **Collapsed groups** are kept per view for the tab's session (`sessionStorage`), so a reload in the tab keeps them.
- **Grouping filters the one sorted sequence,** so each group keeps the view's order, manual order included (FR-05.8).

**DS-44 Initial presentation** *(handoff FR-05.10)*. Saved defaults and remembered choices always win (FR-11.7).

| Context | First-time default |
| --- | --- |
| Lists, Unsorted | Chronological year, ascending; combined (no grouping); Rows |
| Folders, root | Manual order; Grid (TON-174) |
| Shared views (viewers, guests) | Same defaults; guests always start from these (FR-11.9) |
| Mode on entry (desktop owner) | Viewing (DS-45) |

- **Folders and root:** with no arrangement yet, manual order falls back to creation order. This makes the sidebar tree the user's own arrangement.
- **Manual order before anyone arranges a list:** for a person who hasn't arranged a list, it falls back to the order in which albums were added to that list, oldest first. A viewer's manual order never starts from the owner's arrangement (FR-05.2).

*As built in TON-35:*
- **Every first-time default** in the table is built, for the owner's views. Shared views wait for M7, and the mode for TON-37.
- **Manual order shows these fallbacks** until rearranging writes positions (TON-36):
  - a list's albums in the order they were added, ties by ID;
  - folders and lists in creation order;
  - Unsorted newest first, as DS-51's inbox. Until TON-36, "newest" means the album's creation, so an album leaving its last list doesn't yet come to the top.

*As built in TON-36:* manual order is the person's arrangement (TS-16): arranged items by their keys, then the rest in these fallback orders. DS-51 keeps Unsorted's top, so an album leaving its last list now comes to the top.

**DS-45 Viewing and editing modes.** These reconcile FR-04 with a Linear-like feel: the mode controls chrome, and edit intent switches modes. *(FR-04.1, FR-04.2)*

- **Viewing** is the default. It shows a clean list or grid: no checkboxes, drag handles, add-rows, or inline-edit affordances. The inspector shows values read-only.
- **Editing** shows checkboxes, drag handles (manual sort only), "+ Add album" at the end of a list, and inline-editable cells (title, artist, year on double-click or Enter). Inspector fields become editors.
- **Toggle:** a segmented control in the view header (`View | Edit`) and the shortcut `E`.
  - The mode is app-wide, persists per device, and is not synced.
  - The active mode is always visible in the header. Editing mode also tints the header's bottom border with `accent.solid`.
- **Edit intent switches the mode.** Pressing an editing shortcut (`C`, `M`, `L`, `⌫`, rename), using an edit command from the palette or context menu, or pasting a link in viewing mode switches to Editing first. A polite live region announces "Editing mode on".
- **Leaving editing mode** with an inline edit open: a valid value is committed (normal save states apply); an invalid value keeps the editor open with its error, and the mode does not switch until the user fixes or discards it.
- **No toggle** appears for viewers of shared content (a "View only · Shared by {name}" pill instead) or on mobile. Editors of a share get it on the desktop (DS-70).

*As built in TON-37:*
- **The toggle** is a segmented control labelled "Mode", `View | Edit`, before View options in the header of the root, folders, lists and Unsorted. E switches it, outside text fields.
- **The mode is kept on the device** as `tonaris:mode:<accountId>`, Viewing when unset. Below 768 px, the toggle is hidden and the mode reads as Viewing.
- **Announcements:** switching announces "Editing mode on" or "Editing mode off", politely.
- **Edit intent** switches to Editing first: N, ⇧N and the "+" menu, "New list" in an empty view, F2 in the tree and on an album row, Edit on a failed write, M, and a drop that moves a folder or list onto the tree (decided with the creator on 23 October 2026).
- **Leaving Editing** commits every open inline editor, the tree's name editor included, as leaving its field would:
  - a valid value is saved, and the mode switches;
  - a blank new name is discarded;
  - a refused value keeps its editor open, focused, with its error, and the mode stays.
- **Unchanged in both modes:** keyboard rearranging, View options, and opening folders and lists. Selection checkboxes and "+ Add album" come with selection and capture. *(Selection came with TON-231, DS-50: X is edit intent and switches to Editing; leaving Editing clears the selection.)*
- **Interface state only:** switching sends nothing, and the server judges every write the same (FR-04.2).

*As built in TON-322:* cards have no handle. In Editing mode under Manual, a card drags itself (DS-49).

**DS-46 Album inspector.** It opens with Enter or a click on a row, shows the album at `?album=:id`, and Esc closes it. With the inspector open, J/K moves to the next or previous album. Sections, top to bottom: *(FR-03.1–FR-03.4, FR-06.2–FR-06.4, FR-01.6, FR-01.8, FR-14.1)*

1. **Artwork** (240px), title and artist credit.
2. **Chronology:** release type (Album / EP / Single / Compilation / Unknown), a Live switch, original release year, and recording year or range (for every album since TON-326; until then only when Live was on). Hints explain which year sorts.
3. **Links:** one row per service, each with Open, Replace, and Remove (editing). A pending alternative link from capture (FR-06.4) shows as a notice: "Another Spotify link was found for this album · Replace · Dismiss".
4. **Custom fields:** applied fields with editors (DS-26), then "+ Add field".
5. **Lists:** membership chips with × to remove and "+ Add to list" (`L`). With no memberships, an "Unsorted" chip.
6. **Info:** source service and date added to the collection.
7. **Footer (editing):** "Delete from collection…" in danger text. *Moved to the header, beside Close, in TON-162 (below).*

*As built in TON-38:*
- **Opening:**
  - a click on an album's row or card, except its drag handle. Opening the inspector narrows the view, so in Editing mode, with the inspector closed, a click on a row waits 300 ms for a double-click, which edits the cell instead. A card opens at once in either mode, since cards have nothing to double-click (TON-159; the creator kept the rows' wait, 4 November 2026);
  - Enter on a row or card in Viewing mode. In Editing mode, Enter on the title, artist or year still edits the cell (DS-45).
  - From a view, opening adds a history entry. With the inspector open, focus moving to another album (J, K, the arrows, a click) shows that one in place.
- **Closing:** Esc, unless a field, dialog, popover or menu has the keys, or the Close button.
- **Viewing mode** shows the values. **Editing mode** makes them editors:
  - **title, artist, original year and recording year or range:** fields that save on Enter or leaving them and discard on Escape, as one `album.update` (TS-21);
  - **release type** (a segmented control) and **Live** (a switch): saved as chosen.
  - **Refusals** stay with their reason and send nothing, as in DS-45. Clearing the recording years of an album with no original year reads "Give the album its recording year or its release year.", and the years stay. Since TON-326, switching Live off keeps the recording years, so it is never refused.
  - **Leaving Editing mode** saves open fields, or stays for a refused one (DS-45). Offline, the editors are read-only, with "You're offline. Changes can wait until the connection is back."
- **The sort hints:** "Sorts by its original release year.", "Sorts by its recording year." or "Sorts by its release year, as the recording year is unknown."
- **Links and Custom fields** show a line each until their features arrive: "Links to Spotify, Apple Music, Qobuz and Tidal arrive with link capture." and "Custom fields arrive in a later version." Links arrived in TON-46, and custom fields in TON-50 (below).
- **Lists:**
  - **The chips** link to their lists, with the folder path as their tooltip, or to Unsorted.
  - **In Editing mode,** a chip's × removes the album from the list, with "Removed from {list}" and Undo (DS-50). Undo puts the entry back at the end of the list.
  - **"+ Add to list", or L,** opens "Add '{title}' to a list": the owner's lists the album isn't in, with their folder paths, moved through with Tab or ↑ and ↓. Choosing one announces "Added {title} to {list}".
    - *As built in TON-177* (from the creator's manual testing, 7 November 2026; there can be thousands of lists): **a "Find a list" field** has the focus, a combobox over the lists as the palette's is (DS-115). ↑ and ↓ move through them, Enter or a click adds.
    - **Before typing, 8 lists:** under "Recent", the lists albums were most recently added to, newest first, from the entries' added dates, so the same on every device; then, under "Other lists" ("Lists" with no recent ones), others by path up to 8. "Type to find the other {n} lists." counts the rest.
    - **Typing** finds lists whose path, their folders' names and their own, holds every typed word, case- and accent-insensitively (FR-12.5), each word marked where it matches. Lists whose name matches the whole text come first, prefix before word before the rest, then the others, each by path. At most 50 show, with "Showing 50 of {n}. Keep typing to narrow them down."; none, "No lists match '{text}'."
    - With no list left to offer, the dialog keeps its "It's in every list already, or there are no lists yet." and has no field.
- **Info** shows "Added {date}", from the album's ID. The source service arrives with capture (M3).
- **Artwork** is the letter tile until capture brings artwork URLs (decided with the creator on 23 October 2026). *As built in TON-48:* the album's artwork through the image proxy, named "Cover of {title}". In Editing mode, an "Artwork URL" field under it ("https://…") saves on Enter or when left; empty clears it, and one that isn't an https link stays with "Give the artwork as an https link, such as https://example.com/cover.jpg."
  - *As built in TON-112:* **"Find artwork"**, a small button under the field, opens a popover titled "Artwork from the Cover Art Archive", with "For “{title}” by {artist}".
    - It shows "Searching…", then up to 8 covers in three columns, each through the image proxy over its letter tile, with the album's title and "{year} · {type}" under it.
    - Choosing one closes the popover and saves its address as the artwork, as a typed URL is saved.
    - "No covers found." when none has a front. A failure shows its reason, such as "Couldn't reach MusicBrainz. Try again.", with Try again.
    - Offline, the editor isn't shown, so neither is the button.
- **Delete from collection…** arrives with Trash (M5).
  - *As built in TON-162* (from the creator's manual testing, 4 November 2026): **"Delete from collection…" is a trash icon in the header, beside Close,** in view however long the details are; at the foot it was out of view on a laptop. It is a ghost icon button, named "Delete from collection…", turning danger red on hover, with the tooltip "Delete from collection… ⌘⌫". It shows in Editing mode only, and not offline, and opens the same confirmation as ⌘⌫ (DS-50). The footer button is gone. Phones are read-only, so their sheet has none.

*As built in TON-46:* **Links** (FR-06.2, FR-06.3).
- **Viewing mode:** a row per service the album has a link for: its name, and the URL's host and path as a link that opens the page in a new tab. Each row is itself an explicit choice of service (DS-25), so it stays a plain link after TON-47. With none: "No links yet."
- **Editing mode:** a row for every service.
  - **A linked service:** **Replace** and **Remove**.
  - **Replace** turns the row into a field labelled "Spotify link", with the URL selected and the placeholder "Album or track link". Enter or leaving it saves; Escape discards. Empty or unchanged, it closes without sending anything.
  - **A refused link** stays in the field with its reason, as capture gives it (DS-48), or "This is an Apple Music link. Paste a Spotify link here."
  - **Remove** applies at once, with "Removed the Spotify link" and Undo (DS-50).
  - **A service without a link:** "Add Spotify link", which opens the same field, empty.
- **Each row** shows its save state (DS-80). The stream replaces the link as typed with its canonical URL.
- **Offline,** the rows are read-only, as the album's fields are (DS-81).
- **Capture's kept link** ("Another Spotify link was found for this album · Replace · Dismiss") comes with the capture interface (TON-45).

*As built in TON-104:* **a Links row opens where the account's link setting says** (DS-94): the service's page in a new tab, or its app. Its tooltip is the canonical URL either way.

*As built in TON-138:* **Editing offers only the services the person uses** (DS-94): a row for each service that's on, and for any service the album already links, whose link keeps Replace and Remove. Viewing still shows only the links the album has.

*As built in TON-50:* **Custom fields.**
- **Applied fields** are rows, by name, each with its value. With none in Viewing mode: "No custom fields."
- **Editing mode:**
  - each row has its editor (DS-26), and × "Remove {field}", which clears the value, with "Removed {field}" and Undo;
  - "+ Add field" lists the unused fields, then "Create field…".
- **"New field"** (shared with DS-60):
  - Name; Type (Text, Number, Date, Yes/no, Single choice, Multiple choice); for choice types, Options, with "Add option" and × per option, empty rows left out;
  - **Create field**, or ⌘Enter;
  - the inspector applies the new field once it is defined;
  - the reasons are the server's, such as "'Rating' already exists. Choose another name."

*As built in TON-45:* **the kept link's notice** heads the Links section while the album still has the kept link: "Another Spotify link was found for this album", the pasted link, and **Replace** and **Dismiss**. Replace sets the pasted link, switching to Editing first. The notice lives in the tab that captured, until replaced, dismissed or reloaded.

*As built in TON-123* (from the creator's manual testing, 31 October 2026): **the Links section's links read as links.** Each address is in the link colour (`accent.solid`), as the app's other text links are, with an underline that is faint at rest and solid on hover, then a ↗ that says it opens outside Tonaris. Still no service logos (DS-19).

*As built in TON-160* (from the creator's manual testing, 4 November 2026): **a paste adds a link to the open album.** Adding links by hand after MCP made the albums took a click on the album, a trip to the panel's bottom-right corner, and a paste. Now, with an album open on desktop, no text field focused and no dialog, popover or menu open, ⌘V puts each pasted link in its service's row instead of capturing it (DS-48).
- **Each link is checked as a typed one is,** and its service is its own. A link that can't be one gives capture's reason in a toast, and two for one service read "Paste one Tidal link at a time."; either sends nothing. The album's own link again reads "The album already has this Tidal link."
- **It is an edit:** it switches to Editing first. Offline it sends nothing, with "You're offline. Changes can wait until the connection is back."
- **What it did** is an Undo toast (DS-50), "Added the Tidal link", "Replaced the Spotify link" or, for several, "Added the Tidal and Qobuz links", announced with the album's title. Undo takes an added link off, or puts a replaced one back.
- **In Editing mode,** under the rows: "Paste a link to add it to this album."

*As built in TON-124* (from the creator's manual testing, 31 October 2026):
- **The artwork fills the panel's width,** up to 500 px, the size of the covers Find brings (the Cover Art Archive's `front-500`). It is 347 px in a 380 px panel, and stops at 500 from a 533 px panel up. It stays a square over its letter tile (DS-23).
- **Find** replaces "Find artwork": a ghost button to the right of the Artwork URL field, on its row, as in the manual entry form (DS-47). Assistive technology still hears "Find artwork". The popover is unchanged.

*As built in TON-173* (the creator picked variants 14B and 15C from TON-166's mock, 7 November 2026):
- **The top takes the cover's color.** A wash behind the panel's content, from the cover's hue at its top to transparent 28rem down. Its color is `oklch(0.21 c h)`: h is the cover's main hue, c its chroma capped at 0.08 (`washColor` in `packages/ui/src/lib/wash.ts`). 0.21 is the lightest at which every text color, a field's placeholder included, keeps 4.5:1 for every hue; the token test checks all 72 hues in 5° steps.
  - **The main hue** is read in the browser from the image the proxy serves, which lets the web app's origin read its pixels (CORS, with `Vary: Origin`). It is fetched apart from the panel's `<img>`, which keeps showing at once (TON-159), downscaled to 24 × 24, and counted in 512 color buckets weighted toward saturated mid-tones, so a cover's color wins over a plain ground. Nearly transparent pixels don't count.
  - It fades in over 200 ms once read; a cover read before shows its wash at once, as does reduced motion. An album without artwork, or a cover that can't be read, keeps the plain panel.
- **Properties.** The read-only facts gather in one block at the end, labels in `fg.tertiary` on the left (8rem), values in `fg.primary` on the right: in Viewing mode the release type, live, the original year and the recording years (shown for a live album or one that has them, TON-326), with which year sorts, which leaves no Chronology section; then, in both modes, Added, In lists ("None, in Unsorted" for none) and Links, the services by name. It replaces Info. Editing mode keeps Chronology's fields above.
- **Dividers.** A `border.subtle` line above each section, 20 px over its heading; sections are 20 px apart.

*As built in TON-175* (16A): **a list chip takes its list's color** (DS-27): a 16% ground over the panel and a 40% edge in it, its × too; the name stays `fg.primary`.

**DS-47 Manual entry form.** A 560px dialog titled "New album" (desktop). Shortcut ⌘Enter saves; Esc asks before discarding entered data. *(FR-02.4, FR-02.6, FR-13.2)*

- **Field order:**
  1. Title*
  2. Artist credit*
  3. Release type + Live
  4. Original release year
  5. Recording year or range (for every album since TON-326)
  6. Artwork URL (with live preview)
  7. Spotify / Apple Music / Qobuz / Tidal / YouTube Music links
  8. Custom fields (+ Add field)
  9. Destination list
- **Year rule** in the helper text: "Required: original release year — or, for live releases, the recording year or release year." *As built in TON-326:* "Required: the original release year or the recording year — either one, or both."
- **Validation** runs on blur and on submit. Errors appear inline under each field and are summarized at the top for screen readers.
- **Destination list** is an optional combobox. It defaults to the current list when opened from one; otherwise it reads "No list (goes to Unsorted)".
- **Opened from a failed capture:** the form is pre-filled, and a banner explains why: "We couldn't read this link — complete the details below."

*As built in TON-38:*
- **Its description:** "Title, artist and a year are required. Everything else can wait."
- **Artwork URL, links and custom fields** are shown in order with a line each until their features arrive: "Artwork arrives with link capture." (decided with the creator on 23 October 2026), and the same lines as the inspector's.

*As built in TON-45:* **from a capture,** a note under the description gives the reason it came to the form, or "We couldn't read this link — complete the details below." when there is none.
- **Asked for details,** or "None of these": prefilled with capture's values, such as Apple's title, artist and year. The link fields give way to "The link is kept: {link}". Saving completes the capture, which keeps the link and the sources of the values left as offered (TS-15), and announces "Adding {title}".
- **After a failure:** the pasted link is in its service's field. Saving adds the album as usual and dismisses the failed capture.
- **"Add album" opens the capture dialog;** manual entry is its "Enter manually".

*As built in TON-50:* **"Custom fields"** replaces its line, with the inspector's editors and × per field, and an "Add field…" select of the unused fields and "Create field…". A select rather than a menu stays inside the dialog. Saving applies the fields after the album. A form completing a capture has none.

*As built in TON-48:* **"Artwork URL"** replaces its line, with the placeholder "https://…". It is optional, checked when left and on submit, with the inspector's reason.

*As built in TON-181* (from the creator's manual testing, 8 November 2026; there can be thousands of lists, and a select showed them all): **the List field** is a button with the chosen list's path, or "No list (goes to Unsorted)", and a chevron. A click, ↓, Enter or Space opens a popover at its width, on the dialog's layer (DS-18), with "Find a list" as "Add to a list" has it (DS-46, TON-177).
- Before typing, "No list (goes to Unsorted)" comes first, then the 8 suggested lists. Typing finds lists by the words of their path, as there.
- ↑ and ↓ move, and Enter or a click chooses and closes the popover. The current choice has a check.
- Esc closes only the popover. The capture dialog's List field is the same (DS-48).

*As built in TON-112:* **"Find artwork"** sits under the Artwork URL, as in the inspector (DS-46), searching for the form's title and artist. Until both are filled, it is disabled with "Enter the title and artist first". Its popover is on the dialog's layer (DS-18). Choosing a cover fills the field. A form completing a capture has no Artwork URL, so no Find artwork.

*As built in TON-46:* **links** replace their line: "Spotify link", "Apple Music link", "Qobuz link" and "Tidal link", each optional, with the placeholder "Album or track link". TON-131 added "YouTube Music link".
- **Checked when left and on submit,** like the other fields, with the inspector's reasons, and named in the summary.
- **Saving** adds the album, then its links, then its entry in the list. The server stores each link's canonical URL.
- **Validation:**
  - **The messages:** "Give the album a title.", "Give the album an artist.", "Give the album its recording year or its release year." (for every album since TON-326), "Enter the year as four digits, such as 1986." and "The recording period ends before it starts."
  - **On submit,** an alert at the top reads "Check {n} fields: {names}.", and the first field with a problem takes the focus.
- **The destination** is a native select of "No list (goes to Unsorted)" and the owner's lists with their folder paths. A combobox can replace it when there are more lists than a select suits.
- **Saving** adds the album, then its entry in the list, closes the form, and announces "Added {title}".
- **Esc, Cancel or closing** with anything entered asks "Discard this album?" ("What you entered isn't saved."), with Keep editing and Discard.
- **It opens from:**
  - the sidebar's + Add album;
  - "Add album" below a list's rows in Editing mode, and as an empty list's action;
  - Edit on a failed album save, as it was entered, with its list. Saving it dismisses the failure.

  Each switches to Editing first.

*As built in TON-161* (from the creator's manual testing, 4 November 2026): **the release type starts at Album,** as nearly every album entered by hand is one. That holds from "Enter manually", after a failed capture, and when capture asks for details without a type, as its prefills never carry one. Edit on a failed save keeps the album's own. Unknown stays a choice, and an untouched form still closes on Esc without asking.

**DS-48 Link capture.** *(FR-02.1–FR-02.3, FR-02.5, FR-02.9–FR-02.11, FR-01.7, FR-06.4, FR-14.4, FR-15.3, X-04)*

- **Paste anywhere:** ⌘V with no text field focused, in a list, Unsorted, root, or folder view (desktop owner only).
  - In a list, links go to that list.
  - Elsewhere they are saved without a list. A toast offers "Add to list…" (`L`).
  - *As built in TON-160:* with an album open in the inspector, the paste goes to that album's links instead (DS-46). C and "+ Add album" still capture with it open.
- **`C` or "+ Add album"** opens a capture popover. It has a multi-line input (one link per line), a destination combobox, and an "Enter manually" link that opens DS-47.
- **Inline progress:** each link becomes a placeholder row at its insertion point, showing skeleton artwork and "Resolving link…". The row becomes the real album on success.
  - **Failure:** the row turns into an inline error row with the reason and three actions: **Retry**, **Enter manually** (pre-filled), and **Dismiss**. The pasted link is preserved until dismissed.
  - **Reasons for links that can't be read** (TS-40), *as built in TON-39*:

    | Case | Reason |
    | --- | --- |
    | Not a link of the five services | "This doesn't look like a Spotify, Apple Music, Qobuz, Tidal or YouTube Music album or track link." (TON-131 added YouTube Music) |
    | A YouTube link that names no album or playlist (a video, a channel, the player's `/browse/` page) | "This YouTube link doesn't name an album or a playlist. In YouTube Music, open the album and copy its link from Share." (TON-131; "or a playlist" since TON-325) |
    | A YouTube mix, Liked Music or Watch Later | *As built in TON-325:* "This YouTube list can't be an album's link. In YouTube Music, copy an album's or a playlist's link from Share." |
    | A service's link that isn't an album, track or playlist | *As built in TON-325:* "This Spotify link doesn't name an album, track or playlist." (with the service's name) |
    | A playlist link, in capture | *As built in TON-325:* "A Spotify playlist isn't an album Tonaris can look up. Add the album by hand, with the playlist as its Spotify link." |
    | An album or track link whose id looks cut off | "This Spotify link looks incomplete. Copy it again from Spotify." |
    | A short link that leads nowhere | "This Spotify short link doesn't lead to an album, track or playlist." (TON-325) |
    | A short link Spotify didn't answer | "Couldn't reach Spotify to open this short link. Try again." |

  - **Reasons for links that go to manual entry** (TS-41), *as built in TON-42*. The form opens with the link kept, and for Apple with iTunes Lookup's title, artist and year:

    | Case | Reason |
    | --- | --- |
    | No step identified the album | "Tonaris couldn't find this album in MusicBrainz. Enter its details; the link is kept." |
    | A Qobuz or Tidal track link | "A Tidal track link doesn't say which album it's on. Enter the album's details; the link is kept." (with the service's name) |
    | A Spotify track with the bridge off | "Tonaris can't ask Spotify which album this track is on right now. Enter the album's details; the link is kept." |
    | The service no longer has it | "Spotify doesn't have this anymore. Check the link, or enter the album's details." (with the service's name) |
    | A source that can't be reached (`provider_unavailable`) | "Couldn't reach MusicBrainz. Try again, or enter the details manually." (with the source's name) |
    | MusicBrainz has the album but no year (FR-02.6), *as built in TON-44*; the form is prefilled with MusicBrainz's values | "MusicBrainz doesn't know when this album first came out. Enter its year; the link is kept." |
- **Outcome toasts**, replacing the row where relevant:

  | Outcome | Toast | `album.capture`'s result (TON-44) |
  | --- | --- | --- |
  | Confident match, added to this list | "Already in your collection — added to this list" | `match: "reused"`, `alreadyInList: false` |
  | Already in this list | "Already in this list" (the row flashes) | `alreadyInList: true` |
  | Restored from Trash (FR-14.4) | "Restored from Trash and added" | `match: "restored"` |
  | Different link already saved for that service (FR-06.4) | "Kept your existing Spotify link · Review" | `keptLink` |

- **Uncertain match:** an inline decision card in the row asks "Is this the same album?"
  - It shows the existing album (artwork, title, year, services) and plain-language evidence: matching identifiers, title, artist and year.
  - Actions: **Same album — link it**, **Different album — save separately**, **Decide later**. "Decide later" keeps the item pending in the batch report.
- **Batches** (more than one link) show a progress panel in the bottom-right, e.g. "Adding 12 · 8 done · 2 need you · 1 failed", which expands into the BatchOutcomeReport (DS-84).
- **Capacity refusals** appear inline with a link to the usage meter (DS-98).

*As built in TON-45:*
- **Pasting:** ⌘V on desktop captures every pasted line that looks like a link: an `http(s)` URL, a `spotify:` URI, or a service's host without the scheme. Other lines are dropped, and a paste with none does nothing.
  - It acts unless a text field has focus or a dialog, popover or menu is open (DS-78), and waits while offline.
    - *As built in TON-318:* offline, a paste captures nothing and says "You're offline. Changes can wait until the connection is back.", as a paste onto an open album does. Before, it vanished without a word.
  - It switches to Editing first (DS-45).
  - At most 200 links at once: "Add up to 200 links at once."
- **The capture dialog,** "Add albums", opens from `C` and every "Add album": the sidebar's, the empty list's and the one below a list's rows.
  - It has "Paste Spotify, Apple Music, Qobuz, Tidal or YouTube Music album or track links.", a Links textarea ("One link per line"), and the List select from manual entry, defaulting to the list on view.
    - *As built in TON-181:* the List field finds lists by typing, as manual entry's does (DS-47).
  - **Add** or ⌘Enter captures every non-empty line; a line that isn't a link gets its reason in its row. With none: "Paste at least one Spotify, Apple Music, Qobuz, Tidal or YouTube Music link."
  - "Enter manually" opens DS-47 for the chosen list.
- **Placeholder rows** sit at the top of the destination view, the list or Unsorted, in "Albums being added", whatever the sort, since the album's place is known only once it is identified. The section scrolls past 40% of the view.
  - Each row has a skeleton tile and the link's host and path.
  - Pending: "Resolving link…", with `aria-busy`; unanswered: "Waiting for an answer…".
  - Failed: the reason in danger text, with Retry, Enter manually and Dismiss.
  - Needing details: the reason, with Enter manually and Dismiss.
  - Fitting several albums: the decision card, and Dismiss.
  - Saved: the row goes and the album is in its place. A new one is announced, "Added {title}".
  - The rows are this browser's captures, kept across reloads.
- **The decision card** (as TS-44 shapes it; TON-44's note). DS-48's "Is this the same album?" compared a saved album with a new one. Since G2, an uncertain match is a choice between MusicBrainz albums.
  - It asks "Which album is this?", with a button per candidate's title. A candidate already saved reads "In your collection · {artist}, {year}".
  - **"None of these"** opens manual entry, which saves the album unidentified with the link.
  - **"Decide later"** folds it to "Fits more than one album." with **Decide**. In Activity and the report it starts folded.
- **Outcome toasts,** for a capture made on its own:
  - a new album whose row was on screen raises none;
  - elsewhere: "Added '{title}' to '{list}'", or "Added '{title}' to Unsorted" with **Add to list…**;
  - "Already in your collection — added to this list", or "Already in your collection" without a list, with Add to list…;
  - "Already in this list", and the album's row flashes;
  - "Restored from Trash and added", or "Restored from Trash";
  - "Kept your existing Spotify link", with **Review**, which opens the inspector at the album.
  - **Failed:** "Couldn't add an album from this link", the reason, Retry and Enter manually, persistent.
  - **Waiting for the person:** "Choose which album this link is", with Decide, which opens the destination view; or "Add this album's details", with Enter manually.
  - A batch's captures raise none; its panel and report carry them.
- **The capture panel,** bottom right, shows while a batch of captures is underway: "Adding 4 · 1 done · 1 need you · 1 failed". It opens Activity at the batch's report, and goes once nothing is underway.
  - The batch's toast counts albums: "Couldn't add 2 of 4 albums". A batch that wholly saves is announced as "4 albums added."
- **Reasons** for a capture waiting for the person: details give capture's reason; a choice reads "This link fits more than one album. Choose which it is."
- **Capacity:** a refusal shows its reason in the row. The link to the usage meter comes with DS-98 (TON-60).
- **Activity and reports** name a capture by its link until saved: "Add an album from open.spotify.com/album/…".

*As built in TON-122* (from the creator's manual testing, 31 October 2026): **each Add album button shows C in its tooltip**: the sidebar's, an empty list's and the one under a list in Editing mode. The tooltip reads "Add album" with the key after it, dimmer, as menus show keys, and the buttons carry `aria-keyshortcuts="C"`. Offline it still reads "You're offline". The sidebar's Hide sidebar and the header's Show sidebar show `[` the same way.

*As built in TON-336* (FR-02.13, from the creator's album-covers tool): **an album list becomes a checklist in Add albums.**
- **Getting there:** text in Links that starts as a JSON object is read as an album list (TS-137), as it is typed or pasted. ⌘V of one in the workspace, where links would be captured, opens Add albums with it, for the list on view; offline it says "You're offline", as a paste of links does. The dialog's description adds "or an album list." with **Learn more** (Help's `add-albums/import-an-album-list`).
- **A list that fits** replaces Links with its checklist, labelled with what it holds: "13 albums by Slipknot, from Tidal", leaving out an artist or a service its albums don't share.
  - **All albums** comes first, with "3 of 13 chosen"; it ticks or unticks them all, and shows a dash while some are ticked.
  - Then a row per album, all ticked: its title, then "2001 · Album" (DS-43's group names), with the artist first for a list of several artists'. One already in the destination list ends with "In this list". The rows scroll past 18rem.
  - No covers: artwork shows only through the image proxy (TS-103), so covers come once the albums are saved.
  - **Paste something else** clears it and brings Links back.
  - **Add** reads "Add 11 albums" and imports the ticked ones into the chosen list. With none: "Choose at least one album."
- **A list that doesn't fit** keeps the text in Links with the reason under it, naming the album: "Album 3 ('Iowa')'s release_date "2001/08/28" isn't a date like 2001, 2001-08 or 2001-08-28." Add does nothing until it's fixed.
- **While it saves,** each album has a placeholder row in the destination, as a capture does: a skeleton tile, "{title} · {artist}", and "Adding…". A failed one keeps its reason with Retry and Dismiss; there's nothing to enter manually. Several show the capture panel and report, counting albums; one on its own gets a capture's outcome toasts.

**DS-49 View options and rearranging.**
- **View button** in the header, or `V`, opens a popover:
  - Sort: lists offer Year / Name / Manual; folders offer Name / Created / Manual.
  - Direction toggle, disabled for Manual.
  - Grouping: None / Release type (lists and Unsorted only).
  - Layout: Rows / Grid.
  - Footer: "Use account defaults" and "Save as my default". Defaults live in Settings → Preferences.
- **Rearranging** happens only with Manual sort, on desktop (FR-05.2, section 2.2).
  - **Pointer:** drag handles in editing mode.
  - **Keyboard:** ⌥↑ / ⌥↓ moves the selected item by one; ⌥⇧↑ / ⌥⇧↓ moves it to the top or bottom; "Move to position…" in the palette takes a number.
  - Each move announces "Moved {name} to position {n} of {total}".
  - Trying to rearrange under another sort shows a hint with the action "Switch to manual order".
- **Moving items between containers** is a collection edit (editing mode).
  - **Pointer:** drag onto a sidebar tree item.
  - **Keyboard:** `M`, "Move to…", opens a folder/root picker.
  - **Adding albums to lists:** `L`, "Add to list…". In a list, albums can also be dragged onto another list in the sidebar, which adds a membership and doesn't remove the current one; holding ⌥ moves them instead (remove here, add there).
  - **Sharing preview:** the picker footer and drag-hover tooltip show the destination's SharingImpact (DS-69) before anything applies.
  - **When effective sharing would change**, a confirmation popover lists the change ("Will become visible to 2 people and anyone with the 'Metal' link"), with Move and Cancel. When nothing changes, the move applies immediately.
    - *As built in TON-226 (decided by the creator, 14 November 2026):* Move to… and drops onto the tree read the move's SharingImpact first (the dialog's preview has usually read it already). When someone newly sees it or stops seeing it, or, for an editor, when who sees it changes, the standard confirmation (DS-28) "Move '{name}' to '{destination}'?" opens, with "The folder and everything in it" or "The list", the preview's lines, and Move, Cancel focused. Unreadable, it says "Its sharing effects couldn't be checked." Otherwise the move applies at once.
  - *(FR-01.4, FR-01.5, FR-07.9, FR-07.14)*

*As built in TON-35:*
- **The View button** sits at the end of the header in the root, folders, lists and Unsorted, with `aria-keyshortcuts="V"`. Its popover is titled "View options" for assistive technology.
- **Each choice is a segmented control,** a radio group with the arrow keys between options. Folders and the root have Sort and Direction only.
- **Each choice is remembered for the view** at once and saved to the account (FR-11.7, FR-11.8): the sort with its direction, the grouping, and the layout, each on its own. A choice not made follows the account defaults.
  - Choosing works offline: it waits in the outbox, as it isn't a collection edit (X-04).
  - A conflicting choice from another session is reviewed like any conflict (FR-09.4), with its fields named Sort, Direction, Grouping and Layout, and an unset value as "Account default".
- **"Use account defaults"** clears the view's choices, and is disabled when it has none.
- **"Save as my default"** makes the view's choices the defaults for its kind: sort, direction, grouping and layout for lists and Unsorted, sort and direction for folders and the root. It is disabled when they already are.
- **Rearranging** comes with TON-36. Until then, Manual shows DS-44's fallbacks.

*As built in TON-36:*
- **Rearranging,** under Manual sort only:
  - **Keyboard:** ⌥↑ and ⌥↓ move the focused item by one, and ⌥⇧↑ and ⌥⇧↓ to the top or bottom, in rows and cards. Focus follows the item.
  - **Pointer:** a row's drag handle, in Editing mode (TON-37). A 2 px `accent.solid` line shows where it would land, and an overlay with its name follows the pointer.
  - **Grouped,** an item moves among its own group's items, in the one arrangement (FR-05.8).
  - **Each move is announced** politely: "Moved {name} to position {n} of {total}", counted within the group when grouped.
  - **Under another sort,** ⌥↑ or ⌥↓ moves nothing. An info toast says "Rearranging works in manual order", with "Switch to manual order".
  - **It works offline,** being presentation (X-04).
  - **"Move to position…"** waits for the command palette (TON-63).
    - *As built in TON-230 (decided by the creator, 14 November 2026):* **⌘K's "Move to position…"** acts on the focused album, or the focused folder or list row, in a view in manual order; there is no album menu, so the palette is its one place. A dialog "Move '{name}' to position" says "It's at {n} of {total}." and takes a whole number, the field labelled "Position" with "From 1 to {total}" under it. Out of range, "Enter a whole number from 1 to {total}." takes the hint's place and nothing moves; the current position closes it and moves nothing. Grouped, the count is the group's. The move is announced like the others, and the focus stays on the item. Under another sort it is unavailable with "Rearranging works in manual order", and with nothing focused in the view, "Focus an album, folder or list in the view first". Being presentation, it needs no Editing mode and works offline.
- **Moving folders and lists:**
  - **`M`, "Move to…",** acts on the focused tree item, else the focused folder or list row of a view, else the folder or list the view shows. The dialog lists Collection and the folders that can take it, indented by level, and ↑ and ↓ move between them.
    - *As built in TON-183* (from the creator's manual testing, 8 November 2026; there can be hundreds of folders): **a "Find a folder" field** has the focus, a combobox over the places, as "Find a list" is (DS-46). ↑ and ↓ move through them, and Enter or a click moves. Each folder shows as its path, its parent folders dimmed ("Metal › Black").
    - **Before typing** (decided with the creator): Collection first, then under "Recent" the folders this device last moved things into, by this dialog or by dragging, newest first, then under "Other folders" ("Folders" with no recent ones) others by path, 8 folders in all. "Type to find the other {n} folders." counts the rest.
    - **Typing** finds folders whose path holds every typed word, and Collection by its name, as "Find a list" finds lists: names that match first, at most 50, with "Showing 50 of {n}. Keep typing to narrow them down."; none, "No folders match '{text}'."
    - **The dialog sits at 12% of the window's height**, as the palette does, and keeps its top edge while open (decided with the creator), so a shorter list or a longer preview moves only its bottom edge.
  - **Dragging** a folder or list from its row or the tree onto a folder in the tree, or onto Collection, moves it.
  - **After a move,** the destination opens in the tree, and "Moved {name} to {destination}" is announced. The item follows its new parent's arranged items, in creation order among the rest.
  - **While offline,** M does nothing and the tree takes no drops (DS-81). A refused move is reported like any failed write (DS-107).
  - **Since built:** L, "Add to list…", came with TON-38 (DS-46), and SharingImpact previews with TON-71 (DS-69). Dragging albums onto a list in the sidebar came with TON-229 (below).

*As built in TON-229 (decided by the creator, 14 November 2026):*
- **Albums drag onto lists in the sidebar.** In Editing mode on a computer, an album row's handle shows in the person's own lists and Unsorted whatever the sort; under Manual it still rearranges too. Cards have no handle; L is the keyboard's way.
- **A drop on a list adds the album to it,** announced "Added {title} to {list}" as L's dialog announces it, and it stays in the list on view.
- **Holding ⌥ at the drop, from a list, moves it:** out of the list on view, into the other, announced "Moved {title} to {list}", with the toast "Moved to {list}" and Undo.
- **While dragging,** a list that would take the album gets the `accent.soft` background, and under the overlay's name "Add to {list}", or "Move to {list}" with ⌥. A list the album is already in, a folder, and every list while offline take nothing. Albums in a share the person edits can't be dropped on their own lists, another collection.
- **No sharing preview** shows for an album, as L's dialog shows none: SharingImpact (DS-69) covers moving folders and lists.

*As built in TON-322* (from the creator's manual testing, 22 November 2026), replacing TON-229's "cards have no handle": **cards drag themselves.**
- **In Editing mode on a computer, under Manual,** an album card, and a folder or list card, drags from anywhere on it among the view's cards. A press that moves less than 6 px is still a click, so a card still opens.
- **Where it lands:** left or right of the card under the pointer, by the half of it the pointer is in, shown by a 2 px `accent.solid` line in the middle of the gap, as tall as the cover. While a drag lasts, half the gap around each card counts as the card, so a drop between two cards lands there.
- **The dragged card** fades to 40%, as a dragged row does, and its name chip follows just right of the pointer, wherever the card was taken.
- **A card does what its row's handle does** (decided by the creator): an album card in the person's own list or Unsorted drags onto their lists in the tree in any sort, as TON-229 has it, and a folder or list card onto a folder in the tree, or Collection, to move it.
- **On a touch screen,** a swipe on a card scrolls the grid; rows' handles still drag.

**DS-50 Removal and deletion feedback.** *(FR-01.11, FR-01.8, FR-14.1, X-07)*

| Action | Feedback |
| --- | --- |
| Remove album from list (`⌫`) | Immediate, with undo toast "Removed from {list} · Undo" (8s) |
| Delete list (single or multi-select) | Immediate move to Trash, with undo toast "{n} lists moved to Trash · Undo". Undo runs Trash recovery. |
| Delete folder | Standard confirmation dialog: hierarchy counts and the first names, "albums stay in other lists or Unsorted", sharing effects (*as built in TON-226:* when it, anything inside or a folder above is shared, "While it's in Trash, {the people it's shared with / anyone with a link to it / both} can't open it or anything inside; recovering it gives them access again.") |
| Delete album from collection (`⌘⌫`) | Standard confirmation dialog: "Removes it from every list and Unsorted; recoverable from Trash for 30 days" |

*As built in TON-55:*
- **Triggers:**
  - ⌫ (Backspace or Delete) deletes the focused folder or list, in the sidebar or a folder's rows, switching to Editing mode;
  - Editing mode adds **Delete list** or **Delete folder** to a folder's or list's header.
  - *As built in TON-228:* **in a list, ⌫ on a focused album takes it out of that list**, switching to Editing mode: "Removed {title} from {list}" is announced and a toast "Removed from {list}" offers Undo, as the inspector's chip × does (one removal for both). The album stays in its other lists or in Unsorted. Elsewhere, such as Unsorted or a share the person only views, ⌫ on an album does nothing. The shortcut reference and the palette call it "Delete a folder or list, or remove an album from the list".
- **A list** goes at once, with "1 list moved to Trash" and Undo, which recovers it. A page showing what went goes to the nearest folder that stays, or the collection.
- **A folder** asks first:
  - the title "Delete folder 'Metal'?";
  - the scope "The folder and 2 lists inside it: Doom, Sludge" (first three names, then "…"), or "The folder, which is empty";
  - "Albums stay in their other lists or in Unsorted." and "Recoverable from Trash for 30 days.";
  - the action "Move 1 folder and 2 lists to Trash";
  - Cancel focused.
- **The live region** says "Moved Metal to Trash" and, on Undo, "Recovered Doom".
- **Multi-select** comes with selection (X).
  - *As built in TON-231 (decided by the creator, 14 November 2026):* **selecting albums**, in lists and Unsorted, in Editing mode on a computer:
    - **X** selects or deselects the focused album, switching to Editing mode first. **⇧↑ and ⇧↓** add the album above or below, from where the last range started. **Esc** in the view clears the selection, before it would close the inspector; so do leaving Editing mode and leaving the view.
    - **Checkboxes** "Select {title}": in a row's title cell before the artwork, and over a card's cover at its top left. *As built in TON-232 (from the creator's manual testing, 14 November 2026):* with nothing selected, an album's box shows only on its hover or focus (a row keeps its room); once any is selected, every album shows one. A card's is a white ring with a soft shadow, without a tile, at the cover's top-right corner (*TON-234:* the top-left holds the EP, Single or Compilation label; a save-state badge there steps to its left); a row's a 14 px square in `border.strong`; selected, both fill with `accent.solid` and a check. A click selects or deselects; ⇧-click adds the albums from the last one chosen. They are out of the tab order (the grid's cells are its stops), and a click hands the focus to their cell.
    - **Selected** rows and cards take `bg.selected`, with `aria-selected`; the grid is `aria-multiselectable`.
    - **The selection bar** sits under the albums: "{n} albums selected" (polite), then **Add to list…**, **Remove from {list}** (in a list), **Delete…** in danger text, and × "Clear selection". Offline, its actions are disabled, as every edit is (DS-81).
    - **⌫ in a list, ⌘⌫ and L** act on every selected album while some are; a focused folder or list in the sidebar still takes ⌫ itself.
    - **Add to list…** is titled "Add {n} albums to a list" and offers the lists not all of them are in ("They stay in their other lists too."; none: "They're all in every list already, or there are no lists yet."). The ones not in it join in one batch, announced "Added {n} albums to {list}", with the toast "{n} albums added to {list}" and Undo. With no list to offer, the dialog takes the focus itself, so Esc closes it there.
    - **Removing** takes them out in one batch: "Removed {n} albums from {list}", the toast "{n} albums removed from {list}" with Undo.
    - **Delete…** confirms "Delete {n} albums from your collection?", naming the first three, "Removes them from every list and Unsorted." and "Recoverable from Trash for 30 days.", with "Move {n} albums to Trash". Each goes to Trash as its own unit, in one batch, then "{n} albums moved to Trash". In a share the person edits: "Delete {n} albums from '{share}'?", "Removes them from every list in '{share}'." and "{owner}'s other lists keep them.", with Delete.
    - **After removing or deleting,** the selection is cleared, so Undo brings the albums back unselected. Adding keeps it.

*As built in TON-57:* **deleting an album.**
- **Triggers:** ⌘⌫ (Ctrl+⌫ elsewhere) on the inspector's album, else the focused album; and **Delete from collection…** in the inspector's header in Editing mode (at its foot until TON-162).
- **The confirmation:**
  - title "Delete 'Bleach' from your collection?";
  - scope "It leaves 2 lists: Doom, Later." or "It leaves Unsorted.";
  - consequences "Removes it from every list and Unsorted." and "Recoverable from Trash for 30 days.";
  - action "Move to Trash".
- **After confirming:** "'Bleach' moved to Trash", and the inspector closes.

*Planned for editors in P-TON-47 (decided with the creator, 10 November 2026; FR-07.20, FR-07.21):* an editor gets the same feedback inside a share, with Undo where an owner has it (removing an album from a list, deleting a list). Undo runs Trash recovery for them too. The confirmations differ:
- **A folder:** the consequences add that only its owner can restore it, from their Trash.
- **An album:** the scope names the share's lists it leaves, and the consequence says it leaves every list in the share, while the owner's other lists keep it. It doesn't say whether it goes to Trash, which the editor can't tell (FR-07.21).

*As built in TON-195:*
- **A list:** "1 list moved to Denis's Trash", with Undo.
- **A folder:** "Albums stay in their other lists." and "Only Denis can restore it, from their Trash.", with "Move 1 folder and 2 lists to Denis's Trash".
- **An album:** "Delete 'Nightfall' from 'Metal'?", "It leaves 1 list: Doom.", "Removes it from every list in 'Metal'." and "Denis's other lists keep it.", with **Delete**; then "'Nightfall' left 'Metal'".
- **The shared folder or list itself:** ⌫ on it says "Only its owner can move or delete the shared folder or list itself. You can rename it, describe it and color it." (the API's words) and deletes nothing. A folder or list inside another share the person edits isn't one: it moves and deletes within that share (TON-213).

**DS-51 Unsorted placement** *(handoff FR-05.4)*:
- An album entering Unsorted, whether new or leaving its last list, is placed at the **top** of the owner's Unsorted manual order. Unsorted behaves like an inbox.
- Positions are not retained when an album leaves and later returns.
- New albums added to a **list** go at the **end** of the adding owner's manual order, which suits lists used as rankings.
- Viewers' arrangements place newly added albums at the end.

*As built in TON-36:* the server keeps these places in the commands that change memberships and parents (TS-16).
- **An album leaving its last list** gets a key at the top of the owner's Unsorted. A new album does too, once Unsorted has keys; before that, Unsorted's fallback order, newest first, already puts it on top.
- **An album joining a list** loses its Unsorted key, and one removed from a list loses its key there. So each returns as new.
- **New albums in a list** have no key, so they follow the arranged ones: the end.
- **A moved folder or list** loses its key in its old parent.
- **Viewers' arrangements** come with sharing (M7).

---

## 6. Trash

**DS-55 Trash view** (desktop only). A table of **units**, each row showing:
- type icon and name;
- what the unit contains (e.g. "Folder · 6 lists, 2 folders" or "Album");
- deletion date;
- expiry: relative ("Expires in 12 days"), with the exact date on hover or focus; under 3 days the text turns `status.warning`;
- former location.

Folder units expand to show their contents read-only. Contents are labelled "Part of '{folder}' — restore or delete the folder to act on these" and have no actions of their own. A local name filter narrows the table; this is not global search. Actions per unit: **Restore** (`R`) and **Delete permanently…**. The header has **Empty Trash…**. *(FR-01.12, FR-01.13, FR-01.17, FR-12.1)*

*As built in TON-59:*
- **The table:** "Trash", newest deletion first, with the columns Name (an album with its artist), Contents, Deleted (medium date), Expires and Was in.
  - **Contents:** "Folder · 2 lists, 1 folder", "List" or "Album".
  - **Expires:** "Expires in 12 days" or "Expires within a day", in `status.warning` under 3 days. Its focusable tooltip shows the date and time.
  - **Was in:** "Collection", "'Metal'", "'Metal' (in Trash)", "A deleted folder", or "—" for albums.
- **The header:** "Filter by name" and **Empty Trash…** (disabled when empty).
- **Empty states:** "Nothing in Trash. Deleted items stay here for 30 days.", and "Nothing in Trash matches 'x'." for the filter.
- **A folder's name** is a disclosure button. Its contents, nested and read-only, are under "Part of 'Metal' — restore or delete the folder to act on these."
- **Row actions:** **Restore** (R anywhere in the row) and **Delete permanently…**.
- **On a narrow screen:** "Trash is on the desktop app."

**DS-56 Recovery prompts.** All prompts preview the effective sharing through SharingImpact (FR-07.14). *(FR-01.14–FR-01.16, FR-14.2, FR-14.3, FR-07.10)*

- **Destination** (original parent unavailable): a dialog explains "'{parent}' is in Trash or no longer exists. Choose where to restore '{item}'." It offers a tree picker of active folders and the root, then **Restore** or **Cancel**.
- **Name collision:** a dialog explains "'{destination}' already has a list or folder named '{name}'." It offers a name input pre-filled with the current name, selected for editing; Tonaris never auto-renames. A "Choose another location…" link opens the picker. Then **Restore** or **Cancel**.
- **Skipped memberships** (container or album restore): a toast reads "Restored · 2 memberships skipped". A **Details** button opens a report listing each skipped album or list with its reason.
- **Same-album conflict** (album restore): a dialog shows both records side by side with the explanation from FR-14.3, and three actions:
  - **Keep the active album** (cancels the restore);
  - **Delete the active album, then restore…**, which leads to the standard confirmation dialog;
  - **Cancel**.

*As built in TON-56:*
- **Album restore** (TON-57) asks nothing about place or name. A same-album pause shows "Restore 'Bleach'?":
  - "'Bleach' is already in your collection as the same album. Restoring would make two records of it, so nothing has changed: both stay as they are.";
  - both records, the one in Trash and the active one;
  - **Keep the active album** (focused), **Delete the active album, then restore…** (which confirms the deletion first: "Move to Trash and restore"), and **Cancel**.
- **One flow for every surface:** Undo now, the Trash view later. The client asks before sending, from the collection it holds; the server checks again.
- **Destination:**
  - title "Restore 'Doom'";
  - "'Metal' is in Trash or no longer exists. Choose where to restore 'Doom'." ("Its folder" when the parent's name is unknown);
  - "Collection" and the active folders, nested, as a radio group;
  - **Restore** or **Cancel**.
  - *As built in TON-183* (decided with the creator, 8 November 2026): "Find a folder" over Collection and every active folder, as Move to… has it (DS-49), with the dialog's top kept the same way. Collection is checked at first; a click or Enter picks another, which gets the check, and Restore restores.
- **Name:**
  - the same title, and "'Collection' already has a list or folder named 'Doom'.";
  - a "Name" field with the name selected, and "Choose another location…";
  - **Restore** (or Enter) or **Cancel**. A taken or invalid name is refused with its reason.
- **After:** "Restored 'Doom'", or "Restored · 2 memberships skipped" with **Details**.
  - **The report:** "Skipped while restoring 'Doom'", "These albums weren't put back in their lists. Everything else was restored.", and each "{title} · {artist}" with "The album is in Trash" or "The album was deleted permanently", plus "· was in '{list}'";
  - **Done**.

**DS-57 Permanent removal.** Both use the standard confirmation dialog (DS-28) with "This can't be undone", and the button names the count, e.g. "Permanently delete 34 items". *(FR-01.18, FR-14.5)*
- **Delete permanently:** for an album unit, the dialog shows the slot that will be freed.
- **Empty Trash:** totals by type.

*As built in TON-59:*
- **Delete permanently:**
  - title "Permanently delete 'Bleach'?";
  - scope "The album 'Bleach' · Nirvana, with its links and field values" and "Frees 1 album slot.", or "The list 'Doom'" / "The folder 'Metal' and the 2 lists inside it" with "Its albums stay in their other lists or in Unsorted.";
  - "This can't be undone.";
  - action "Permanently delete 3 items".
- **Empty Trash:**
  - title "Empty Trash?";
  - totals ("2 albums", "1 list");
  - "Albums still in your collection stay; purged albums free their slots." and "This can't be undone.".
- **After:** "Deleted 'Bleach' permanently" or "Trash emptied", with "· 1 item was already gone" when a unit had left Trash meanwhile.

---

## 7. Custom fields

**DS-60 Settings → Custom fields.** A table of definitions with columns for name, type, options (count; expandable), and usage ("Used by 214 albums · 3 in Trash"). *(FR-03.6–FR-03.18, X-09)*

- **Create:** a dialog for name, type, and, for choice types, an options list editor.
- **Rename:** inline; uniqueness errors appear inline (X-06).
- **Type change** is a select in the row's edit panel.
  - **Used field:** the select is disabled, with "Used by 214 albums (3 in Trash). Create a new field of the type you need instead." and a **Create new field** button. *(FR-03.12)*
  - **Choice to non-choice:** an inline warning lists the options that will be discarded before saving. *(FR-03.13)*
- **Options** can be added, renamed inline, and removed with ×.
  - Removing an **unused** option is immediate, with no dialog.
  - Removing a **used** option opens the standard confirmation dialog with the field, the option, affected album counts (active and Trash), and "Changes are visible in {n} shared lists" when relevant. *(FR-03.17)*
- **Delete field** always opens the standard confirmation dialog, even when unused. It lists the definition, options, and values across active and Trash albums, shared-view effects, and "This can't be undone — Trash and album restore won't bring it back". *(FR-03.18)*
  - *As built in TON-226:* **the shared-view effect,** for both removing a used option and deleting a field, when some of the albums outside Trash are in what the owner shares: "{n} of these albums are in what you share: the people you share them with stop seeing {'Calm' / this field} on them." (one: "1 of these albums is in what you share: the people you share it with stop seeing … on it."). AI clients' approvals say "Some of these albums are in what you share: the people you share them with stop seeing it."
    - *As built in TON-317:* only folders and lists shared by an open invitation to edit count, as viewers and links never see custom fields: "{n} of these albums are shared with people who can edit them: they stop seeing … on them." (one: "1 of these albums is shared with people who can edit it: they stop seeing … on it."). AI clients' approvals say "Some of these albums are shared with people who can edit them: they stop seeing it."
- **Applying fields to albums** happens in the inspector (DS-46). The "+ Add field" menu also has "Create field…", which opens the create dialog and then applies the new field.

*As built in TON-53:*
- **The table:** columns Name, Type, Options ("3 options", or "—" for other types) and Usage ("Used by 214 albums · 3 in Trash", "Used by 1 album", "Unused", or "—" before the counts arrive).
  - Usage comes from `GET /v1/fields/usage`, read again whenever the fields or values change.
  - **New field** sits above the table. At 50 fields it is disabled, with "You've reached 50 custom fields. Delete one to add another."
  - With no fields: "No custom fields yet. Create one for anything you track, such as a rating or where you bought an album."
- **Each row's name is a disclosure button** opening its edit panel below it.
- **The panel's Name** saves on Enter or when left; Escape reverts. A refused name stays with its reason, such as "'Mood' already exists. Choose another name."
- **Type:**
  - **locked:** the select is disabled, with "Used by 1 album. Create a new field of the type you need instead." (or "Used by 3 albums (1 in Trash). …") and **Create new field**;
  - **discarding:** "Changing to Text discards its options: Calm, Loud." with **Change type** and **Keep options**;
  - any other change saves at once.
- **Options:**
  - each label is an input, "Option 'Calm'", saved like the name;
  - × "Remove Calm";
  - a "New option" input with **Add option** (or Enter), refusing a label in use: "'Calm' already exists. Choose another label.";
  - "No options yet." when empty.
- **Removing a used option:** title "Remove option 'Calm'?"; scope "Chosen on 12 albums in 'Mood'" and "3 of them in Trash"; consequences "Those albums keep the field, empty." (single choice) or "Those albums keep their other options.", then "This can't be undone."; action "Remove from 12 albums".
- **Delete field:** title "Delete field 'Mood'?"; scope "The field and its 3 options: Calm, Loud, Odd" (or "The field"), and "Values on 214 albums, 3 of them in Trash" (or "No album uses it"); consequence "This can't be undone — Trash and album restore won't bring it back."; action "Delete field".
- **If a read fails:** "Couldn't check where 'Calm' is chosen. Try again." or "Couldn't check what deleting 'Mood' affects. Try again."

---

## 8. Sharing

**DS-65 Sharing dialog.** Notion-like, opened from the header **Share** button or `⇧S`. Owner only, desktop. *(FR-07.1–FR-07.16, FR-11.3)*

```
┌ Share "Death Metal" · folder ───────────────────────────────┐
│ Viewers don't see your custom fields; people who can edit   │
│ see them all, to fill them in. Sharing a folder includes    │
│ everything inside it, now and in the future.                │
│                                                             │
│ [ Invite by email…                    ] [Invite]            │
│  Anna K.       anna@…      Accepted                   ⋯     │
│  bob@…                     Pending · email failed  Resend ⋯ │
│ Also visible through "Metal": 2 people · link               │
│ ─────────────────────────────────────────────────────────── │
│ Link sharing                                         [ on ] │
│  Anyone with the link can view and forward it.              │
│  [ https://tonaris…/s/… ]                           [Copy]  │
└─────────────────────────────────────────────────────────────┘
```

- **Disclosures** (FR-07.14) are always visible at the top, compact and non-dismissable, so they are seen before Invite or Enable. The link disclosure sits next to the switch.
- **Missing display name:** the Invite button and link switch are replaced by an inline "Add a display name to share" field (FR-11.3). Viewers see this name instead of your email.
- **Per-person status:** Pending / Accepted, plus the email delivery state: sending… / sent / failed with **Resend**. *(FR-07.5)*
- **Row menu:** "Remove access", which revokes. Inherited access is listed read-only, with a link to the ancestor's dialog.
- **Disabling the link** needs an inline confirmation: "Turn off link? This link stops working permanently; turning it back on creates a new one."
- **Errors:** an unregistered recipient gets an inline error that keeps the typed email: "No Tonaris account uses this email. Invitations only work for existing members — you can share a link instead." *(FR-07.4)*

*As built in TON-65:*
- **Opening it:** a **Share** button in a folder's or list's header (hidden below 768px, disabled offline), **⇧S** for the focused or viewed folder or list, and the palette's "Share…".
- **Title:** "Share "{name}" · folder" or "· list".
- **Disclosures:** the description reads "Viewers see every custom field these albums use, including ones you add later.", plus, for a folder, "Sharing a folder includes everything inside it, now and in the future."
  - *As built in TON-317 (10 December 2026):* the first sentence reads "Viewers don't see your custom fields; people who can edit see them all, to fill them in." Viewers, guests and their AI clients get no custom fields or values (FR-07.12); no page had shown them.
- **Without a display name:** a field labelled "Add a display name to share", with "Viewers see this name instead of your email." and **Save**, takes the place of Invite and the link section.
- **Inviting:**
  - The field reads "Invite by email…", with **Invite**.
  - A refusal shows under it in `status.danger`, as an alert, and keeps the address. Inviting yourself says "You can't invite yourself."
  - **"People with access"** lists each invitation: the person's display name if they set one, the address as typed, and Pending or Accepted. Email delivery states and Resend come with TON-66; "Remove access" with TON-67.
- **Inherited access:** "Access from folders above" lists each shared ancestor, nearest first: "Also visible through "{name}": 2 people · link". The name is a button that opens that folder's dialog.
- **The link section:** "Link sharing", with "Anyone with the link can view and forward it." beside the switch.
  - **On:** the link shows read-only, and **Copy** turns into "Copied".
  - **Turning off** shows the confirmation inline, with **Turn off** and **Cancel**.
  - **The link is the same each time the dialog opens** (TS-32).
- **Offline:** "You're offline. Sharing waits until you're back.", and the controls are disabled.
- *TON-67 adds the row menu:* a "More for {name or address}" button opens a menu with **Remove access**, which revokes the invitation, pending or accepted, and reads the dialog again.
- *TON-66 adds delivery:* a pending row reads "Pending · sending…", "· sent", "· email failed" or "· email not confirmed", with **Resend** for the last two. While anything is sending, the dialog reads again every 1.5 s until it settles.

*As built in TON-294 (decided with the creator, 18 November 2026; FR-07.3, FR-07.4, FR-07.23):*
- **The field** reads "Invite by name or email…". While it has the focus, the owner's people show under it in a "Your people" list: before typing, "Recent", the 8 most recently shared with, then "Type to find N more people."; while typing, those whose name or typed address matches, in any spelling (FR-12.5), whole-name matches first.
- **Each person** has their avatar and display name, then the address the owner typed for them; without a name, the address. Someone who invited the owner shows their name only. Only when two show the same name does each add "· shares "{name}" with you".
- **Choosing:** ↑ and ↓ move, wrapping; Enter or a click invites that person at once, with the role beside the field. Before typing nothing is active; typing makes the first match active. With no person active, Enter or **Invite** invites the address typed, as before. Escape closes the list first, then the dialog.
- **Not offered:** people with a pending or accepted invitation to this folder or list.
- **Rows** gain the person's avatar. A person invited by account without an address shows their name only.

*As built in TON-190 (decided with the creator, 10 November 2026; FR-07.14, FR-07.15, FR-07.18):*
- **Roles:** each person's row has a role select, "Can view" or "Can edit", named "Role for {name or address}", after its status. A change saves at once, pending or accepted, and the dialog reads again.
- **Inviting:** a role select beside the address, "Role for the invitation", starting at Can view and kept for the next invitation.
- **Inherited edit access:** a view invitation whose person already edits through a folder above reads "Also editable through "Metal"" under the row, from the settings' `editableThrough`.
- **The editor disclosure** is part of the always-visible description, so it is read before anyone is invited: "People who can edit also add, change, move and delete what's inside, and what they add stays in your collection."
- **The link section** is unchanged: links stay view-only.

**DS-66 Invitations inbox.** `/invitations` lists pending invitations: the owner's display name, collection name and type, and date, each with **Accept** and **Decline**.
- **From email:** the email link lands on `/invitations/:id`, which requires sign-in as the recipient.
- **Wrong account:** "This invitation is for a different account — sign out and sign in with that email".
- **Invalid invitation:** "This invitation is no longer available".

*(FR-07.5, FR-07.6)*

*As built in TON-66:*
- **The inbox:** each pending invitation is a row: the collection's name in quotes, then "A list from Denis · 29 Oct 2026", with **Accept** and **Decline**, named for the collection.
  - Accepting says "Accepted "{name}". It's in Shared with me."
  - With none it says "No invitations are waiting for you."
- **The email's page** shows the same row. Then:
  - after accepting, or opened again later: "You accepted this invitation. It's in Shared with me.";
  - after declining: "Declined. Nothing was shared with you.";
  - for someone else's, the wrong-account sentence, and nothing about the invitation;
  - for anything not available (declined, revoked, left, gone or in Trash): the unavailable sentence.
- **Answering** is online-only: offline, the buttons are disabled.
- **The email** reads: subject "Denis invited you to view "Doom" on Tonaris"; text "Denis invited you to view the list "Doom" on Tonaris. Open the invitation to accept or decline it:", the link, then "You'll be asked to sign in with this address. The link works only for you: forwarding it gives no one access."

*As built in TON-129* (from the creator's manual testing; the creator chose this, 31 October 2026): **a new invitation is announced in the open app.**
- **A notice** (DS-108) reads "Denis shared "Doom" with you", with **View**, which opens the invitation. Several found together read "2 new invitations", with **View** opening the inbox.
- **When:** as the sidebar's Invitations notices them, on load, when the window regains focus, and every minute, so up to a minute late. Another account's invitation can't reach this client's stream.
- **Once per device:** each pending invitation is announced once, those found on load included. On the Invitations pages, new ones are already in view and aren't announced.
- The email and the sidebar's Invitations stay as they were.

*As built in TON-190 (FR-07.18):* an invitation to edit says so.
- **The inbox row:** "A folder from Denis, to edit · 10 Nov 2026".
- **The notice:** "Denis invited you to edit "Doom"".
- **The email:** subject "Denis invited you to edit "Doom" on Tonaris"; text "Denis invited you to edit the list "Doom" on Tonaris.".
- **A role changed later** shows wherever the share is read again: an open shared view after each of the owner's saves, an open shared folder in the tree, and Shared with me when the window regains focus.

**DS-67 Shared with me.** The sidebar section and `/shared` index group references by owner display name.
- **Context menu:** **Leave share…** for invitation-based references, with a small confirmation explaining that the owner must re-invite you; **Remove from Shared with me** for link references.
- **Inaccessible references:** shown dimmed with "No longer available" and **Remove**.

*(FR-07.7, FR-07.13)*

*As built in TON-68:*
- **`/shared`:** a section per owner, headed by their display name.
  - **Each reference:** a people glyph for an invitation, a link glyph for a link, its name in quotes, and "Folder · by invitation" or "List · from a link".
  - **Unavailable:** the name is withheld ("A shared folder or list"), the row is dimmed, and it reads "No longer available" with **Remove**.
- **Leave share…** opens an inline confirmation: "Leave "{name}"? {owner} would have to invite you again.", with **Leave** and **Cancel**.
- **Remove from Shared with me** shows for link-only references.
- **When it's empty:** "Nothing is shared with you yet. Invitations you accept and links you add show here."
- **Later:** the sidebar's per-owner entries, and opening a reference, come with TON-69.

*As built in TON-130:* the sidebar shows the references in its tree, under Shared with me, without owner rows (DS-31).

*As built in TON-190 (FR-07.18):* a share the person can edit is marked.
- **`/shared`:** "Folder · by invitation · you can edit".
- **The tree:** a top entry ends with a pencil glyph, read as ", you can edit this".

**DS-121 People** *(decided with the creator 18 November 2026; built in TON-295; FR-07.23, FR-07.24)*. `/people` lists the person's people, the most recently shared with first.
- **A row** has the avatar, the display name and the address the owner typed (else the address alone), then "You share 3 lists and 1 folder (1 to edit)" and "Shares 2 lists with you", lists first, either line left out at zero, and "Nothing shared now" for neither. It opens the person's page.
- **"Find people…"** finds by name or address as the invite field does (DS-65); with no match it says "No one matches '{text}'.". With nobody: "Nobody yet. People you invite, and people whose invitations you accept, show here."
- **A person's page**, titled with their name, shows the avatar, the name and address, and both lines joined by " · ". Then "You share with {name}" and "{name} shares with you", each folder or list by name in quotes, over "List" or "Folder, with everything inside it", its role and Pending or Accepted, sorted by name. The owner's open their sharing dialog (DS-65) on a desktop and read only on a phone; theirs open the shared view (DS-70), or the invitation (DS-66) while pending. Empty, they read "You don't share anything with {name}." and "{name} doesn't share anything with you now."
- **Actions**, desktop only: **Stop sharing with {name}…** (while the owner shares anything with them) opens the standard confirmation (DS-28): "Stop sharing with {name}?", each folder and list, "{name} loses access to these at once, and to any you share with them from Trash. What {name} shares with you stays." and "This can't be undone: you'd have to invite them again.", with **Stop sharing with {name}**. **Remove from People** acts at once and returns to `/people`. Both are announced.
- **A phone** reaches People from the Shared screen's People row (DS-110), after any invitations.
- *TON-296, TON-297:* under the name and counts, the person's About text, then "Favorite albums": up to four covers in their order, two a row on a phone and four from 640 px, each with its title and artist under it. Both only when the viewer is one of the person's people from their side.
- **Anyone else's page** says "This person isn't one of your people." with a link to People.

*TON-296 (FR-11.16):* the "Shared by" pill of a shared folder or list, for viewers and editors alike, is a button: "View only · Shared by" or "Can edit · Shared by", the owner's avatar and name. It opens a card with the avatar, the name, and, when the person is one of the owner's people, the owner's About text and "See {name} in People". A person's page in People shows their About under the name and counts (DS-121).

**DS-68 Signed-in visit to a shared link.** A banner reads "Shared by {name} · **Add to Shared with me**". It changes to "In Shared with me" after adding. Adding never happens implicitly. *(FR-07.13)*
- *As built in TON-68:*
  - The banner is a strip above the guest page's header, asked for in the browser after the server rendered the page. Guests and the owner don't see it.
  - "In Shared with me" links to `/shared`.

**DS-69 SharingImpact.** A compact block, used in move pickers, move confirmations, recovery dialogs, and the standard confirmation dialog. Each line names people by display name or email as the owner entered it, and link audiences by their source. *(FR-07.9, FR-07.10, FR-07.14)* *TON-294:* a person invited by account without an address, and without a display name now, reads "a Tonaris member".

| Line | Shown when |
| --- | --- |
| **Newly visible to** … | the operation adds an audience |
| **No longer visible through** … | an audience is removed |
| **Still shared directly with** … | direct shares are preserved |
| "Sharing unchanged" | nothing changes |

The block never says "private" while another access path remains.

*As built in TON-71:*
- **The block** is a bordered panel of short lines, announced politely:
  - "Newly visible to Anna, Ben (invited) and anyone with the link to 'Metal'";
  - "No longer visible through 'Metal': Anna and anyone with its link", one line per folder left;
  - "Sharing unchanged" when nothing is gained or lost;
  - "Still shared directly with …" for shares on the item and its contents.
- **People** go by display name, else the address as typed; "(invited)" until they accept.
- **While reading:** "Checking sharing…". **When it can't be read:** "Sharing effects couldn't be checked."
- **Where it shows:**
  - **Move to…:** under the destinations, for the one last focused or pointed at;
    - *As built in TON-183:* for the active one, with ↑ and ↓ or the pointer, from the dialog's opening. In Move to… and the destination prompt, the block keeps room for two lines (decided with the creator), so "Sharing unchanged" and a two-line preview are the same height. Answers kept for half a minute are forgotten after a move, which changes what moving the same item would do.
  - **dragging** a folder or list over a folder it can move into: under its name in the drag overlay, after 150 ms;
  - **recovery:**
    - a restore that would make content visible to anyone asks "Restore '{name}'?", "Once it's back, others can see it.", with the block and Cancel or Restore. An unshared one restores at once, and Undo never asks;
    - the destination prompt shows the block for the chosen place.
- **Rules** (`packages/domain/src/sharing-impact.ts`), previewed by `GET /v1/sharing/impact`:
  - a move adds the destination's audiences and removes those of the folders it leaves, less those on the item itself;
  - recovery adds the destination's, and its own shares resume. Asked without a destination for a unit whose folder is gone or in Trash, it answers 422 `required_missing`, as `trash.recover` asks for a place there (TON-151);
  - an album's adds those of its active lists.

*Built for editors in TON-195 (FR-07.20):* an editor's previews name no people and no other share: "Sharing unchanged", or "Who can see it changes". `GET /v1/sharing/impact` answers an editor's move inside a share with the audiences withheld (`withheld`).

**DS-70 Viewer chrome (signed-in).** Same shell. The header shows a "View only · Shared by {name}" pill, has no mode toggle or edit affordances, and offers view options. Desktop viewers can rearrange (DS-49) in their own arrangement. *(FR-05.2, FR-07.17)*
- *As built in TON-69:*
  - **Where:** `/shared/{id}`, opened from Shared with me, with `?c=` for a folder or list inside the share. The header's breadcrumb is "Shared with me"; breadcrumbs inside the share sit above the content.
  - **The content** draws as on guest pages (DS-72): a folder's folders and lists, a list's albums as rows or a grid with Open choosers.
  - **View options** are the workspace's, saved for the viewer and synced. Account defaults apply until they choose.
  - **Rearranging:**
    - In manual order each album row starts with a **Move** button (desktop), which ⌥↑ and ⌥↓ move, ⇧ for the ends. The focus stays with it.
    - A folder's rows move from their links.
    - Outside manual order, the owner's "Rearranging works in manual order" offer applies.
  - **Live:** the page reads again after each of the owner's saves.
  - **When access ends:** the page reads "Not available" and "No longer available. Its owner stopped sharing it with you, or moved it to Trash.", with a link to Shared with me.
  - **Shared with me's** available entries link here.
- *As built in TON-127:* albums show their services as links, as on guest pages (DS-72), following the viewer's link setting.

*As built in TON-133 (decided by the creator, 14 November 2026; FR-07.22):* **"Copy to my collection…"** sits in the header of a share the person views or edits, on a computer (with a copy glyph; disabled offline). Its dialog, "Copy '{name}' to your collection", says "The copy is yours: it has everything inside, now, and no link to the original. Albums you have already join its lists instead of being copied twice." Then:
- **"Find a folder"** picks Collection or one of their folders, as Move to… does (TON-183), with the choice checked.
- **Name**, prefilled with the original's; one taken there is said under it, "'{name}' already exists {at the top level / in {folder}}. Choose another name.", and Copy waits.
- **What it adds** (a status): "It adds 1 folder, 3 lists and 120 albums, 40 of them already yours.", "It creates 2 custom fields of yours." and "'{field}' isn't copied: yours is another kind of field." (only for someone who can edit the share: a viewer's copy has no custom fields, TON-317), and, over a limit, the limit and how far over, with "Nothing can be copied." in `status.danger`, Copy off.
- **Copy** sends it; the toast "Copied '{name}' to your collection" has Open, which opens the copy. The share stays in Shared with me.

**DS-70 for editors** *(planned in P-TON-47, decided with the creator 10 November 2026; FR-07.18–FR-07.21; built in TON-191 and TON-195).* A share the person can edit opens in the same place, with the owner's editing tools on the desktop:
- **The header:** a pill naming the role and the owner, the View | Edit toggle (DS-45), and View options. There's no Share button.
- **Editing** works as in the person's own collection (DS-45, DS-49, DS-50), inside the share only:
  - Move to… offers only the share's folders, and dragging stays inside the share;
  - the shared folder or list itself can be renamed, described and colored, but not moved or deleted;
  - Add albums and New album add to the share's lists;
  - the inspector shows all the owner's fields, used or not, and edits their values, but not the fields themselves.
- **Unchanged from viewers:** sort, grouping, layout and manual order are the person's own.
- **Phones:** a share stays view-only, with the viewer's pill.

*As built in TON-191:*
- **When:** on `/shared/{root}` on the desktop, once Shared with me says the person can edit it; anyone else gets the viewer's page.
- **The header:** "Can edit · Shared by Denis" in place of Share, then, in Editing mode, Rename and Delete (not on the shared folder or list itself), the View | Edit toggle and View options. The breadcrumbs start at Shared with me.
- **Naming:** the owner names folders and lists in the sidebar's tree, which keeps showing the person's own collection, so a share's views ask here. In Editing mode a folder's header has **New list** and **New folder**, and Rename opens the same dialog: "New list in "Metal"" or "Rename "Doom"", one Name field, **Create** or **Rename** and **Cancel**. An empty folder's own New list is left out.
- **Adding albums:** Add albums and New album go into the list chosen, which must be one of the share's: its List field reads "Choose a list in this share" with no Unsorted, and sending without one says "Choose a list in this share."
- **The album panel** edits as the person's own does, with the owner's fields; its lists link inside the share.
- **Losing access:** the view reads again as the viewer's page and says it's no longer available. Edits not saved by then are reported in a toast: "2 changes weren't saved", "You can no longer edit "Metal"."
- **The sidebar and the palette** keep the person's own collection, whatever is on screen.

*As built in TON-195:* **the shortcuts and the palette's commands** act on the share on screen.
- **N, ⇧N and F2** open the name dialog, for the folder on view or the list's folder.
- **M:** Move to… lists only the share's folders, never Collection. On the shared folder or list itself, it says the same as ⌫ and offers nowhere.
- **Dragging** onto the sidebar's folders moves nothing: they're the person's own.

---

## 9. Guest shared pages

**DS-72 Guest page** (`/s/:linkToken`, server-rendered). *(FR-07.1, FR-07.3, FR-07.11, FR-11.9, FR-12.1, FR-06.5)*

- **Minimal header:** small Tonaris wordmark, container name (`text.display`), "Shared by {display name}", and description.
- **Folders:** breadcrumbs plus child rows (DS-41).
- **Lists:** album rows or grid, each album with its service links (TON-127).
- **View options** apply for the visit only, with a note: "Your view settings aren't saved — sign in to keep them".
- **Footer:** "Sign in". No search UI. *As built in TON-131:* then "Terms · Privacy" (DS-119).
- **Live updates** use the same subtle treatment (DS-82).
- **Unavailable or revoked link:** "This link isn't available. Ask the person who shared it for a new one." It reveals nothing about whether the content exists.
- **Link previews:** title, owner display name, and album count, with no artwork (decided 17 October 2026). G1 closed on 21 October 2026, and the creator decided on 14 November 2026 to keep previews text-only (TON-224).

*As built in TON-70:*
- **The frame:** "Tonaris" in `text.title` at the top, and a "Sign in" link at the foot.
- **The header:** the container's name in `text.display`, "Shared by {name}" ("a Tonaris member" with no name), and the description.
- **A folder:**
  - breadcrumbs from the shared root, linking within the share;
  - its folders and lists, folders first and then by name, since the owner's arrangement isn't shared (FR-07.17);
  - each opens with `?c={id}`;
  - an empty one says "This folder is empty."
- **A list:** albums as rows (title, artist, year, Open) or a grid of cards. Rows are 56px with 44px artwork below 768px (DS-110). An empty list says "This list is empty."
- **View options:** segmented controls for Sort (Year, Name), Direction, Grouping (Not grouped, By type) and Layout (Rows, Grid).
  - They start from DS-44's defaults, so year ascending.
  - They're kept in the tab's session per link, under the note.
- **Open:** a popover of the album's services. Each opens in a new tab with `rel="noopener noreferrer"`. An album without links has none.
- **Live:** changes simply appear; DS-82's highlight isn't applied yet.
- **Unavailable:** the title "Not available" and DS-72's sentence.
- **Busy** (TON-211): when the first read is refused for now (the guests' view limit) or fails, the title "Busy right now" and "This page tries again in a moment." It does, after the API's `Retry-After`. A later read that fails keeps the share on screen.
- **Previews:**
  - the page title is "{name} · Tonaris";
  - `og:title` is the name;
  - `og:description` and `description` are "Shared by {name} · {n} albums", counting the whole share;
  - plus `twitter:card` summary and `robots: noindex`; no image.

*As built in TON-126:*
- **View options appear once the page is live,** in a space kept for them. The server renders the defaults, not the visit's view, and the controls can't work before then anyway.
- **Grid cards keep their size** in Safari when the layout changes.

*As built in TON-127:*
- **Each album shows its services as links,** as the album list does (DS-21, DS-22): by name, underlined, with a ↗, in the link colour on hover. The Open button and its popover are gone.
- **They take focus,** since a shared page has no `O` and no grid to keep it. A guest's open the service's page in a new tab with `rel="noopener noreferrer"`; a signed-in viewer's follow their link setting (TON-104).
- **Where:**
  - desktop rows have a Services column of 16 rem after the year, truncating;
  - phone rows show them on a third line, under the artist, and grow to fit; rows without links stay 56px (DS-110);
  - cards show them under the artist and year, wrapping, with each name whole.

*As built in TON-155:* the wordmark at the top links to the landing page (DS-120), named "Tonaris, what it is", with a hover and focus ring.

---

## 10. Search palette

**DS-75 Command palette** (⌘K / Ctrl+K, or the sidebar Search item). *(FR-12.1–FR-12.5, FR-07.13)*

- **One palette for content and commands.** Typing searches content. Commands appear below content results and also match by name. Typing a leading `>` filters to commands only.
- **Result groups:** Folders · Lists · Albums · Shared with me · Commands. Up to 8 per group, with "Show all {n}" to expand within the palette.
- **Album results:** 24px artwork, title, artist, and year.
- **Container results:** icon and name.
- **Every result shows its location.**
  - Owned: "Metal › Doom".
  - Shared: an owner badge plus the accessible path only, e.g. "Anna K. · Doom (shared folder)". Private ancestors are never shown.
- **Highlighting:** the matched substring is highlighted, mapped through accent and case folding and Latin spellings, so "bjork" highlights "Björk", and "kino" highlights "Кино" (TON-201).
- **Opening results:** Enter opens a result; for albums, it opens the containing view with the inspector. ⌘Enter opens an album standalone.
- **Empty query:** recent items and frequent commands.
- **Mobile:** a search icon opens a full-screen search sheet with the same groups.

*As built in TON-61 (owned content):*
- **Opening it:** ⌘K or Ctrl+K, also from a text field, or the sidebar's Search item. ⌘K again or Esc closes it. Searching isn't an edit, so it works offline and in Viewing mode.
- **The palette:**
  - It sits 12% from the top, 640px wide, on the palette layer (DS-18).
  - Below 768px it fills the screen, inside the safe area, opened from the top bar's Search (DS-110, TON-103).
  - Its field reads "Search, or type > for commands…" (TON-63).
  - *As built in TON-182* (from the creator's manual testing, 8 November 2026): the field is a 36px box like other fields, with the search icon inside it, 12px in from the palette's edges. DS-115's ring has room all round it, and the field's text lines up with the results' names. Before, the field filled its 48px strip and the ring touched the palette's edge.
  - With no match it says "No results for '{query}'."
- **Groups:** Folders, Lists, Albums, each with a heading, up to 8 results, then a "Show all {n}" option that expands the group in place.
- **Order within a group** (decided with the creator, 28 October 2026):
  - names that start with the query first;
  - then names with a word that starts with it (after a space or punctuation);
  - then any other match;
  - alphabetical within each tier, by search key.
  - An album ranks by the better of its title and its artist. Ties go by title, then artist.
- **Rows:**
  - A container: its icon, its name, and its location on the right: its folders' path ("Metal › Doom"), or "Collection" at the top.
  - An album, 48px: 24px artwork, its title, then "{artist} · {year}" below. Its location is the alphabetically first path of its lists, plus "+N more" when it is in others, or "Unsorted" (decided with the creator, 28 October 2026).
- **Highlighting:** the match is highlighted in `accent.soft` in each matched field, title and artist alike. A word-start match is preferred.
- **Keyboard:**
  - ↑ and ↓ move through the options, wrapping;
  - Enter opens the active one, or expands "Show all";
  - ⌘Enter opens an album on its own page;
  - the pointer moves the active option too.
- **Opening:**
  - a folder or list opens its view;
  - an album opens in its first list, or in Unsorted, with the inspector.
- **Screen readers:**
  - the field is a combobox over a listbox, with a group per heading;
  - the active option is `aria-activedescendant`;
  - a polite status gives the result count.

*As built in TON-63 (commands):*
- **Commands:** every action shortcut is a command (decided with the creator, 29 October 2026).
  - The list:
    - Go to Collection, Unsorted, Trash and Settings;
    - Hide sidebar or Show sidebar;
    - Switch to editing or Switch to viewing; View options;
    - Add albums from links, Add to list…, Open in…, Delete an album from the collection;
    - New list, New folder, Rename, Move to…, Delete a folder or list;
    - Restore, in Trash;
    - Keyboard shortcuts.
  - Pure navigation keys aren't commands: arrows, J/K, Home/End, Enter, Esc, ⌥↑/⌥↓, ⌘Enter, and ⌘K, which is the palette itself.
  - One list in code (`commands`) feeds both the palette and the reference, so they can't drift.
- **Rows:** a command row shows its name and its keys as `Kbd` chips. Typed text matches commands by name, below the content groups. `>` lists commands only, all of them for a bare `>`, with "No commands match '{text}'." when none do.
- **Acting on the focus:** a command acts on what had the focus when the palette opened, as its key would: the sidebar's focused folder or list, a view's focused row, the inspector's album or the focused album, Trash's focused row. Move to… and Rename also take the view's own folder or list.
  - It runs once the palette has closed, so the focus it returns can't steal from the dialog or name editor the command opens.
  - Opened from the sidebar's Search item, the focus is the button, so only the inspector's album and the view count.
- **Unavailable commands** stay listed, dimmed, with the reason, and choosing one does nothing:
  - "You're offline" for edits;
  - "Open or focus an album first";
  - "Focus a folder or list first";
  - "Focus an item in Trash first".
- **Rename** renames a folder or list in the sidebar's editor. An album's title keeps F2 in its row and the inspector's own field.
- **Empty palette** (decided with the creator, 29 October 2026):
  - **Recent:** the last 8 folders, lists and albums opened anywhere, newest first: a view's route, an album in the inspector, or an album's own page. Kept on this device (20 at most), per account. Ones deleted or in Trash drop out.
  - **Frequent commands:** the 5 commands run most from the palette on this device, ties in list order, topped up with Add albums from links, New list, Go to Unsorted, Switch mode and Keyboard shortcuts.

*As built in TON-72 (shared content):*
- **"Shared with me"** is a group after Albums and before Commands: shared folders, then lists, then albums, collapsed to 8 with "Show all".
- **Where they come from:** the server's search, 150 ms after typing stops, while online (decided with the creator, 29 October 2026).
- **Each row** reads "Shared by {name} · {path}". The path starts at the highest shared folder or list the person can see, so nothing private is named. A shared album shows its first shared list's path, "+n more" for others, and its letter tile.
- **Opening:** a shared folder or list opens in the viewer page (DS-70), from its shared root with `?c=`. An album opens its list there; ⌘Enter does the same.
- **"No results"** waits for the shared answer, reading "Searching…" until then.
- **Offline:** "Shared content isn't searched while offline." shows under the results.

---

## 11. Keyboard map

**DS-78 Shortcuts.** Shortcuts are disabled while a text field has focus, except ⌘K, Esc, and ⌘Enter. ⌘ is Ctrl on Windows and Linux. `?` opens a shortcut reference sheet. All shortcuts are also listed in the palette. *(Q-02, FR-12.2)*

| Keys | Action | Keys | Action |
| --- | --- | --- | --- |
| ⌘K | Command palette / search | `?` | Shortcut reference |
| C | Add album (capture) | N / ⇧N | New list / new folder |
| E | Toggle viewing/editing mode | V | View options |
| ↑↓ or J/K | Move focus | Enter | Open item / inspector |
| X | Select item | ⇧↑/⇧↓ | Extend selection |
| M | Move to… | L | Add to list… |
| ⌥↑/⌥↓ | Move in manual order | ⌥⇧↑/⌥⇧↓ | Move to top/bottom |
| O | Open in service… | ⇧S | Share… |
| F2 | Rename container / edit title | ⌫ | Remove from list (undo) / delete list (undo) |
| ⌘⌫ | Delete album from collection (confirm) | R | Restore (in Trash) |
| G then H / U / T / S | Go to root / Unsorted / Trash / Settings | `[` | Toggle sidebar |
| Esc | Close inspector or popover, clear selection | ⌘Enter | Submit form / open standalone |

*As built in TON-33:*
- **What works:**
  - G then H, U, T or S, within 1.5 s. S goes to Settings → Connections, the only settings page yet;
  - `[` and `?`;
  - N and ⇧N, and F2 in the tree;
  - the tree's arrows, Home, End and Enter.
- **Shortcuts come before the tree's type-ahead** (DS-27).
- **When they wait:** shortcuts are off in text fields, and inside dialogs, popovers and menus.
- **The reference** lists the shortcuts that work; others join it with their issues.
- **TON-34 adds the views' grid keys:** J and K, arrows across a row, and ⌘Home and ⌘End. J and K belong to the grid, not to global shortcuts, so in the tree they stay type-ahead letters.
- **TON-35 adds V,** which opens the current view's View options; it works offline, since choosing isn't an edit. **G then S** now goes to Settings → Preferences.
- **TON-36 adds M,** "Move to…", which waits while offline like N, and ⌥↑ / ⌥↓, with ⇧ for the ends, in the views' grids. The reference lists them.
- **TON-37 adds E,** which switches between Viewing and Editing, and F2 on an album row, which edits its title. M now switches to Editing first.
- **TON-47 adds O,** which opens "Open in…" for the inspector's album, else the focused album. Opening isn't an edit, so it works in Viewing mode and offline.
- **TON-45 adds C,** which opens the capture dialog, switching to Editing first and waiting while offline. The reference lists it as "Add albums from links".
- **TON-38 adds L,** "Add to list…", for the inspector's album, else the focused album, switching to Editing first and waiting while offline; **Enter** on an album, which opens the inspector; and **Esc,** which closes it. The reference lists them.
- **TON-61 adds ⌘K** (Ctrl+K on Windows and Linux), which opens search (DS-75). It works from a text field too, and in the palette it closes it. The reference lists it as "Search", and the sidebar's Search item carries it in `aria-keyshortcuts`.
- **TON-63 makes the reference complete,** built from the palette's command list plus the navigation keys:
  - It gains R ("Restore", under Trash) and ⌘Enter ("Submit a form; in search, open an album on its own").
  - Its sections are Moving around, Views, Albums, Folders and lists, Trash and Help.
  - Every action in it is a palette command with the same keys (DS-75).
- **TON-65 adds ⇧S,** which opens the sharing dialog (DS-65) for the focused folder or list, else the one on view. It works in Viewing mode, waits while offline, and isn't offered on a phone. The reference and the palette list it as "Share…".

---

## 12. Save states, sync, and live updates

**DS-80 Per-item save states.** *(FR-09.3, FR-09.4, FR-13.2, FR-13.3)*

| State | Visual | Behavior |
| --- | --- | --- |
| *pending* | Nothing for the first 300ms, then a 12px spinner in the item's trailing slot. The SyncIndicator shows "Saving…" | Non-blocking; the user keeps working |
| *confirmed* | The indicator disappears | No toast for ordinary edits |
| *failed* | The value rolls back. Danger icon in the slot, inline reason on the field. A persistent toast: "Couldn't save {what} · **Retry** · **Edit**" | Edit reopens the editor with the attempted value. Listed in Activity (DS-81) until resolved or dismissed. |
| *conflict* | The value rolls back to current. Warning icon. Persistent toast: "{What} changed while you were editing · **Review**" | Review opens the **ConflictView**: per field, **Current** (when it changed, and by which session or agent if known) beside **Yours**. Buttons: **Keep current**, which discards the attempt, and **Apply mine**, which resubmits against the current value |
| *unconfirmed* | Cloud-off icon in the slot. The SyncIndicator shows "{n} changes waiting to confirm" | Resolved automatically on reconnect into *confirmed*, *failed*, or *conflict*. A toast appears only if something didn't succeed |

*As built in TON-31:*
- **Markers.** `SaveStateMarker` and `useSaveState(key)` are ready for rows, cards and the inspector, which wire them in with their own issues (TON-33, TON-34, TON-38). Until then, Activity shows each write's marker. A pending marker appears after 300 ms through CSS, so rows need no timers.
- **The failed toast:** "Couldn't save {what}", with the server's reason and **Retry**. **Edit** and the inline reason on the field come with the editors (TON-33, TON-38).
- **The conflict toast:** "{What} changed while you were editing", then "Your change wasn't saved. Review both versions to choose.", with **Review**.
- **The ConflictView** is an alert dialog with a row per field: **Current** beside **Yours**.
  - **Keep current** has the focus, since it changes nothing.
  - **Apply mine** makes the change again through the collection, judged against the current value.
  - Closing it leaves the conflict in Activity.
  - When and by whom the current value changed isn't shown: the conflict outcome carries neither.
- **Failures are kept in the browser like conflicts.** They stay in Activity across reloads until retried or dismissed.
- **Restored writes raise no toast.** A write that was already failed or in conflict when the page loaded is carried by the indicator and Activity.

*As built in TON-32:*
- **More markers,** for a batch's writes (DS-84):
  - *skipped*: a dashed circle in `fg.tertiary`;
  - *needs input* and *needs approval*: a question circle in `status.warning`.
- **In a batch report,** a completed write shows a check in `status.success`. A confirmed write still shows nothing elsewhere (DS-02).
- **No toast of its own.** A write made with others in one action raises no toast. Its batch raises one (DS-84).

**DS-81 Sync indicator and Activity.** The SyncIndicator sits in the sidebar footer. Phones and guest pages have none (below). Clicking it opens **Activity**: a popover listing pending, failed, conflict, and unconfirmed items, plus open batch reports. *(FR-09.3, section 2.3)*

| Connection state | Indicator |
| --- | --- |
| *connected* | Neutral dot, no label; tooltip "Up to date". With saves in flight: "Saving…" (the Activity row since TON-291, below) |
| *reconnecting* | Warning dot, "Reconnecting…". Edits are still accepted as *pending*. |
| *offline* | Danger dot, "Offline — changes can't be saved". A slim banner in the main view reads "Offline — showing what was last loaded". Edit controls are disabled with the tooltip "You're offline". |

The tech spec defines the timing that separates *reconnecting* from *offline*.

*As built in TON-31:*
- **Offline** means the browser reports no network, or the stream has been down for 15 s (TS-24).
- **Before the first connection,** the dot is neutral and the tooltip says "Connecting…".
- **The label** follows the first state that applies:
  1. offline;
  2. reconnecting;
  3. "{n} changes waiting to confirm";
  4. "{n} need review", with a warning dot, while failures or conflicts wait (this keeps them in view once their toasts are closed, DS-02);
  5. "Saving…".

  A long label wraps rather than being cut off. The accessible name was "Sync status: {label}", or "Sync status: Up to date", until TON-291.
- **Activity** lists each write with:
  - its marker;
  - a summary, e.g. "Rename 'Metal' to 'Doom'";
  - its state, e.g. "Saving…", "Waiting to confirm", "Changed elsewhere", or "Couldn't save: {reason}";
  - its actions: **Retry** and **Dismiss** for a failure, **Review** for a conflict.

  Empty, it reads "All changes are saved.", or "Nothing is waiting to be saved." when not connected.
- **Phones and guest pages have no indicator** (decided by the creator on 14 November 2026, TON-224). Phones rely on toasts and the offline banner, and guest pages make no writes. The mobile account menu's indicator and the guest page's dot were planned here first.
- **Edit controls are disabled offline** through `useConnection()`, each from the issue that built it.

*As built in TON-32:*
- **Batch reports.** Activity lists the open batch reports with the writes made on their own, oldest first. A write made with others shows only in its report (DS-84).
- **Size.** Activity is 384 px wide, and scrolls past 70% of the window's height.
- **Opened at a report.** A report's toast opens Activity at that report, with its header focused.
- **"{n} need review"** also counts skipped writes and those needing a choice.

*As built in TON-225 (decided by the creator, 14 November 2026):* **with a share open,** the sidebar's indicator and Activity report that share's writes: its pending, failed and unconfirmed ones and its batch reports, so a share's "View report" opens an Activity that has the report. They follow the collection on screen, as its toasts and their Retry and Dismiss do (`ScreenSyncProvider`).

*As built in TON-291 (decided by the creator, 17 November 2026, from their manual testing):* the dot alone read as an empty field, so the indicator is the **Activity row**, drawn as Search and Add album are:
- **The row** is the History icon and "Activity". The state the label followed above shows at its right, short: "{n} waiting", "{n} need review" in `status.warning`, or "Saving…" with the pending spinner.
- **Up to date,** the right shows how many reports Activity holds, styled like the tree's counts.
- **Reconnecting or offline** takes over the row: a cloud with arrows in `status.warning` and "Reconnecting…", or a crossed-out cloud in `status.danger` and "Offline — changes can't be saved", wrapping.
- **The accessible name** is "Activity: {state}": the label in full, "Up to date" or "Connecting…", then ", {n} reports" when counted. A tooltip says the same while the row shortens it.

**DS-82 Live updates from elsewhere.** *(FR-09.1, FR-07.11)*
- Rows changed by another session, agent, or owner get a 1.2s `accent.soft` background fade.
- New rows appear without motion when off-screen.
- Scroll stays anchored, and focus or selection stays on the same item even if it moves.
- **Concurrent edit in an open field:** an open editor is never overwritten. FR-09.4 applies on commit.
- **Item removed elsewhere:** an open inspector shows "This album was moved to Trash" (or "is no longer shared with you") with Close.

*As built in TON-31:*
- **Telling changes apart.** The client tells a change from elsewhere by the mutation that made it: one this tab didn't write.
- **The highlight.** `useLiveHighlight(key, ref)` puts the `.live-update` class on the row for each such change: a 1.2 s fade, or a static tint under reduced motion.
- **The rows** wire it in with their issues (TON-33, TON-34).

*As built in TON-225 (decided by the creator, 14 November 2026):*
- **Focus follows the item.** A grid keeps its roving focus on the album, folder or list it was on: when a change from elsewhere draws it in another cell, the focus moves with it (`useGridFocus`).
- **Editors get no highlight** of the owner's changes in a share, as guests already don't: a share's reads replace its records as a whole, so there is no single change to point at.

**DS-83 Announcements.** A polite `aria-live` region announces mode switches, moves and reorders, batch completion summaries, and restores. An assertive region announces failures, conflicts, and going offline. Routine confirmed saves are not announced. Pending items set `aria-busy` on their row. *(Q-02)*

*As built in TON-31:*
- **The regions.** The workspace renders both regions from its first render, and features announce through `useAnnounce()`.
- **Going offline** is announced as "You're offline. Changes can't be saved until the connection is back."
- **Failures and conflicts** are announced by their toasts.
  - The toasts have high priority, so Base UI renders them as alerts.
  - It keeps them out of the accessibility tree until F6 moves focus to them (DS-108).

*As built in TON-32:*
- **A batch that saves wholly** is announced politely: "{n} changes saved."
- **A batch that doesn't** is announced by its toast, an alert.
- **Later features** that announce their own outcome, such as a move's "Moved 5 lists to Metal", can replace the batch summary rather than add to it.

**DS-84 BatchOutcomeReport.** Results are grouped in this order: **Needs you** (uncertain matches, destination or name choices, approvals) · **Failed** · **Skipped** · **Unconfirmed** · **Pending** · **Completed**.
- Each item has its reason and its next action: Retry, Edit, Decide, or Enter manually.
- Inputs are kept until the item is resolved or dismissed.
- The report stays in Activity until dismissed.
- Its header line is the summary sentence, e.g. "9 added · 2 need you · 1 failed".

*As built in TON-32* (decided with the creator on 22 October 2026):
- **What a batch is.** The writes of one action, such as creating several lists or adding several albums to a list.
- **While it runs,** its report is in Activity, with its writes in their groups.
- **When it closes by itself.** When every write saves, the report closes by itself, and its summary is announced (DS-83).
- **When it stays.** When any write fails, is skipped or needs the person, the report stays until dismissed. It survives reloads, and keeps the inputs.
- **The groups:**
  - their headings are Needs you, Failed, Skipped, Waiting to confirm, Saving and Completed, each with its count;
  - Completed is folded by default;
  - a conflict is under Needs you, since it needs a decision.
- **The summary sentence** leads with what saved, then follows the groups' order and leaves zero counts out, e.g. "2 saved · 1 failed · 1 skipped".
- **The header** folds the report. Beside it:
  - **Retry all**, for two or more failures;
  - **Dismiss**, once the report stays.
- **Each item** shows:
  - its marker;
  - its summary, e.g. "New list 'Doom'";
  - its reason. A skipped item names what it waited for: "Waits for the folder 'Later', which couldn't be saved. Retry it to save this too."
- **Next actions:**
  - **Retry** for a failure. It makes the change again with the items skipped because of it, and the new writes take the old ones' place in the report. Nothing completed is sent again.
  - **Review** for a conflict.
  - **Edit**, **Decide** and **Enter manually** come with the editors, choices and capture (TON-38, M3, M5).
  - *As built in TON-45:* a capture's failure offers **Retry** and **Enter manually**. One asking for details offers Enter manually, and one fitting several albums the folded decision card, with **Decide**. Activity's own items do the same, with Dismiss.
- **The toast.** A batch that settles with anything unsaved raises one persistent toast instead of one per write:
  - "Couldn't save 2 of 4 changes";
  - the summary sentence;
  - **View report**, which opens Activity at the report.

  It closes once nothing settled in the report is left unsaved.

*(FR-13.4, FR-02.10, FR-02.11)*

---

## 13. MCP connections and approvals

**DS-85 Connection consent** (`/oauth/consent`). *(FR-10.1–FR-10.3, X-03)*
- **Header:** "{Client name} wants access to your Tonaris collection". The client's domain is shown, and names the client supplies are labelled "as provided by the client".
  - *As built in TON-80:* "Name as provided by the client. From {domain}. Returns to {redirect host}." The domain is the host of a CIMD client's ID, the URL its metadata came from, such as chatgpt.com. "Returns to" follows only when the redirect host differs, as for Codex's loopback callback. A DCR client has only the redirect host.
- **Signed in as:** shows the account's email.
- **Mode choice:** radio cards, with **Read-only** preselected.
  - **Read-only:** "Read and search your collection and Trash. Can't change anything."
  - **Manage collection:** "Add, edit, move and organize. These always need your approval in Tonaris: deleting, removing used options, deleting fields, adding an album when a link could be more than one, and copying a folder or list shared with you. Sharing, account settings, export and permanently deleting Trash stay in the app."
- **Buttons:** Connect / Cancel.

**DS-86 Settings → Connections.**
- A list of connections showing client name, mode, connected date, last used, and **Revoke**. Changing the mode means reconnecting.
  - *As built in TON-80:* each row reads "{Mode} · Connected {date} · Last used {date, time}", or "Not used yet" before the first call. Above the list: "To change what a client may do, revoke it and connect it again."
- **Waiting for your approval ({n})** lists pending approvals with links to DS-87.
  - *As built in TON-83:* the section shows only while requests wait, above the server URL. Each row reads "{summary}" over "{client} · Expires in {n} min", with **Review**, which opens DS-87.
  - The sidebar shows **Approvals**, with the count, only while requests wait, between Invitations and Trash (DS-31). It opens Settings → Connections.
  - Both read the requests on load, when the window regains focus, every 30 seconds, and after a decision.
- **Setup instructions** for Claude web, ChatGPT web, and Codex desktop: the MCP server URL with Copy, and 3–4 steps each.
  - *As built in TON-86:* "Connect an AI client", above Connected clients.
    - **The URL:** "Use your own AI account: Claude, ChatGPT or Codex reads and organizes your collection through this server URL.", then the URL with **Copy**.
    - **The picker:** a segmented control for Claude, ChatGPT and Codex. Each shows its prerequisites and four steps, following the vendor's help as of 29 October 2026:
      - **Claude:** any plan, one custom connector on Free, and a Team or Enterprise owner adds it first. Customize › Connectors › + Add › Add custom connector; the name and URL, Continue twice, Sign in now, Add; sign in and choose the mode; turn it on in a chat under + › Connectors.
      - **ChatGPT:** a paid plan such as Plus, with a workspace admin possibly needing to allow it. chatgpt.com/plugins › + Add › Add custom MCP server; the name, Server URL and OAuth, accept the warning, Create as a plugin; install it, sign in and choose; `@` Tonaris in a chat. *TON-85:* the last step adds Refresh on the plugin's page after reconnecting in another mode, since ChatGPT keeps the tool list it fetched first.
      - **Codex:** the ChatGPT desktop app or the CLI, signed in with ChatGPT. Settings › MCP servers › Add server; Streamable HTTP, the URL, save, Restart; Authenticate, sign in and choose; or `codex mcp add tonaris --url …` and `codex mcp login tonaris`.
    - **What a client may do:** DS-85's two mode descriptions, then "When a client asks for something that needs your approval, it gives you a link to approve it here. Requests waiting for you show above, and under Approvals in the sidebar."
    - The consent page and this guide share the mode text (`features/connections/modes.ts`).

*(FR-10.1, FR-10.3)*

**DS-87 Approval page** (`/approvals/:id`). The signed-in owner only; a different account sees "This request belongs to another account". *(FR-10.6, FR-02.9, FR-07.14, X-07)*

- **Header:** "Approve request from {connection name}".
- **Summary sentence:** for example "Move 3 lists and 1 folder (12 lists inside) to Trash".
- **Scope:** an expandable list.
- **Consequences:** SharingImpact, album retention or removal, and recoverability.
- **Expiry:** "Expires in 9:42". The page stops accepting decisions at expiry.
- **Buttons:** **Approve** (danger variant for deletions) and **Decline**.
- **Uncertain-match variant:** the DS-48 decision card, with **Same album** / **Different album** / **Decline**.
  - *As built in TON-83:* the agent proposes one of the link's candidates (`confirm_match`), and the owner approves or declines that choice. The page says: "Add "{title}" from this link"; the link and the list it goes in; and whether it joins an album already in the collection or is saved as a new one. To choose another candidate, the owner declines and tells the agent.
- **After a decision:** "Approved — return to {client} to continue" or "Declined". Revisiting the page shows the recorded decision. An expired or already-used request is explained, and nothing happens.
- **Mobile:** the page is fully responsive and usable. Approving authorizes an MCP operation, so it isn't a browser collection edit (FR-10.6, X-04).
- *As built in TON-83*, the scope's parts, each expandable:
  - the folders and lists, each "List", or "Folder with {n} lists and {n} folders";
  - the albums, each with the lists it leaves, or "In Unsorted";
  - a field with its type and the albums it is on, and each option with the albums choosing it;
  - **Who no longer sees it:** each person ("(invited)" while pending) and "Anyone with the link", through which folder or list.

  Approve uses the danger variant for every operation but a match.

---

## 14. Accounts, settings, and admin

**DS-90 Sign-in.** *(FR-11.1, FR-11.2)*
- **`/sign-in`:** an email field and **Continue**.
- **`/sign-in/verify`:** "Check {email}". It has a 6-digit code input that supports `autocomplete="one-time-code"` and paste, plus the line "Or open the link in the email to sign in on that device". There is a resend button with a 30s cooldown and "Use a different email".
- **The same screen appears for any email.** Unknown or unadmitted addresses get an explanatory email instead, so the UI reveals nothing.
- **Email link:** it opens `/sign-in/verify` and submits the same code automatically (TS-70), then lands on the original destination.
  - Opened on a different device or browser from the one that asked: the page first asks "Sign in on this device?" with **Sign in** and **Cancel**.
  - Expired or used: "This sign-in link has expired or was already used" with **Send a new code**.
- **Messages** (as built in TON-9):
  - wrong code: "That code isn't right. Check the email and try again.";
  - expired code: "This code has expired. Send a new code.";
  - too many wrong codes: "Too many wrong codes. Send a new code.";
  - sign-in limit reached (TS-104): "Too many sign-in attempts. Try again in {n} minutes.";
  - API unreachable: "Couldn't reach Tonaris. Check your connection and try again.";
  - after a resend: "We sent a new code to {email}.";
  - on another device: "This link signs in to Tonaris as {email}." under "Sign in on this device?".
- **The code field** accepts a pasted code with spaces or a dash, and six digits submit by themselves.

*As built in TON-116:* **what Tonaris is, beside the card,** on both sign-in steps.
- **Layout:** from 768 px, the wordmark and the promo on the left, the card on the right. On a phone, the wordmark and the card come first, then the promo. The card comes first in the page's order either way, so its heading is read first.
- **The promo:** "Your albums, organized your way" (`text.display`), then "Paste a link from Spotify, Apple Music, Qobuz, Tidal or YouTube Music, and Tonaris fills in the album from MusicBrainz. Keep it in folders and lists, share it, and take it with you."
- **Four features,** each a Lucide icon in `accent.solid`, a title and a line:
  - "Your AI agents, through MCP": Claude, ChatGPT and Codex search and organize the collection, and destructive actions wait for approval;
  - "Folders within folders, and lists": nesting up to 32 levels (TS-18), and an album in any number of lists;
  - "Share a folder or a list": view-only, by invitation or link, stoppable at any time; *changed in TON-190 on the landing page (DS-120):* "With people you invite, to view or to build it with you, or with anyone who has the link, to view. The rest stays private. Stop sharing whenever you want.";
  - "Your data stays yours": export everything, Trash included, as JSON and Markdown.
- **Last:** "Tonaris is invitation-only for now." in `fg.tertiary`.
- **Only the sign-in steps** have it. Other pages in the same frame, such as approvals and account deletion, don't.

*As built in TON-131:* every page in the sign-in frame has "Terms · Privacy" under the card, in `text.small` and `fg.secondary`, linking `/terms` and `/privacy` (DS-119).

*As built in TON-143:* passkeys on `/sign-in` (decided 31 October 2026: the button and autofill).
- **The button:** **Sign in with a passkey**, a secondary `lg` button under **Continue**. It shows only where the browser has passkeys.
- **Autofill:** the email field is `autocomplete="username webauthn"`. Where the browser can, it offers saved passkeys in the field's autofill as the page opens. Choosing one signs in, and the button cancels that request and asks at once.
- **After signing in:** the page lands where a code would have, the AI-connection continuation included. Closing the browser's prompt says nothing.
- **Messages:**
  - a passkey that doesn't verify the person: "That passkey doesn't ask for your face, fingerprint or PIN, so Tonaris can't use it.";
  - one no account has: "This passkey isn't on a Tonaris account anymore. Sign in with an email code, and remove it from your password manager.";
  - any other failure: "That passkey didn't work. Try again.";
  - and DS-90's limit and connection messages.

*As built in TON-155:* **the card stands alone again.** TON-116's promo is gone: the landing page (DS-120) says what Tonaris is, in full.
- **The wordmark above the card** links to `/welcome`, named "Tonaris, what it is", with a hover and focus ring, on the pages a signed-out visitor reaches: the sign-in steps, the admission landing (DS-91), recovery help, account recovery and the account-deleted page.
- **It stays plain** on pages for signed-in people in the same frame: approvals, connection consent and the agreement screen.

*As built in TON-185* (9 November 2026): **someone already signed in doesn't get the form.** `/sign-in` asks the API in the browser, after the page shows, and sends a signed-in person on, replacing the page in history: to the page asked for (`redirect`, through the same checks), or else to `/`, their last view. This covers the landing page's and guest pages' Sign in, and bookmarks. **An AI client's sign-in stays** on the form (a `redirect` to `/oauth/…`), since the client may have asked for a fresh sign-in (`prompt=login`).

**DS-91 Admission landing** (`/join/:admissionToken`). *(FR-11.2, FR-11.6, FR-11.3)*
1. "You're invited to Tonaris", showing the bound email.
2. **Continue** sends a code to that email and leads to the verify screen.
3. An optional display-name step ("You can add this later").
4. First-run empty state (DS-105).

Invalid, revoked, expired, already-used, or paused invitations each get one plain sentence explaining the status, and nothing else. *As built in TON-24:*
- invalid: "This invitation link isn't valid.";
- revoked: "This invitation has been withdrawn.";
- expired: "This invitation has expired. Ask for a new one.";
- already used: "This invitation has already been used. If you joined with it, sign in.";
- paused: "Tonaris isn't accepting new members right now. Your invitation will work again when it reopens."

**The code email** ("Your code to join Tonaris") links to `/join/:admissionToken#code=…`, which submits the code like the sign-in link does (DS-90).

*As built in TON-75:*
- **The landing:** "You're invited to Tonaris", then "This invitation is for {email}. Continue, and we'll email a code to that address." and **Continue**. Nothing is sent until Continue.
- **The code step:** "Check {email}", with the sign-in page's code field and "Or open the link in the email to join on that device." It has **Join** and "Resend code" after 30 seconds, and no "Use a different email", since the invitation is bound to the address. Code errors read as on sign-in (DS-90).
- **The code link:** in the browser that asked, it shows "Creating your account…" and joins. Elsewhere it first asks "Join on this device?" with "This link creates your Tonaris account for {email}." and **Join** and **Cancel**. A spent link shows "This link has expired or was already used" with **Send a new code**.
- **The name step:** "Add a display name" and "People you share with see this name instead of your email. You can add this later." It has a "Display name" field, **Save**, and **Skip for now**. Saving a blank name says "Enter a name, or skip this for now.". Someone who already has a name skips the step.
- **Then** the collection's first run (DS-105).
- **An unusable invitation:** its sentence is the page's heading, alone. A refusal that arrives later, such as a pause before the code is entered, replaces the step the same way.
- **Rendering:** the page is rendered in the browser. Its URL carries the token, so it sends no Referer, as guest pages don't.

*As built in TON-131:* under **Continue** on the landing, and under **Join** and **Cancel** on "Join on this device?", in `text.small`: "By continuing, you agree to the Terms of use and the Privacy notice.", each name a link opening its page in a new tab. Joining records the agreement, so no agreement screen follows (DS-119).

**DS-92 Settings layout.**
- **Subnav:** Profile · Account · Preferences · Custom fields · Connections · Data.
- **Admin:** appears only for the creator.
- **Danger zone:** at the bottom of Account.

*(FR-11.13)*

*As built in TON-35:* the subnav is a row of links under each settings page's header, the current one underlined in `accent.solid` and marked `aria-current="page"`. It lists the pages built so far, Preferences and Connections; the others join with their issues. Custom fields joined between them in TON-53, and Data after Connections in TON-60. Profile joined first in TON-76, and Account second in TON-77. The account menu's Settings still opens Preferences.

**DS-93 Profile and account.** *(FR-11.3, FR-11.4, FR-11.5, FR-11.16)*
- *As built in TON-296 (decided with the creator, 18 November 2026):* Settings → Profile follows the display name with **Avatar color**, a group of 13 round 44 px swatches, each the avatar's letter in its color: Automatic first, then Rose, Red, Orange, Ochre, Olive, Green, Teal, Cyan, Sky, Blue, Violet and Magenta (hues 0 to 330 every 30). The chosen one has an accent ring, and a choice saves at once. Under it, "Automatic picks a color from your name. Every color keeps the letter easy to read." Then **About**, one line saved as the name is, with "A line about you and your music, up to 160 characters (n now). People you invite, and people whose invitations you accept, see it." and "Saved.".
- *As built in TON-297 (decided with the creator, 18 November 2026):* **Favorite albums** follows: "Up to 4 of your albums. People you invite, and people whose invitations you accept, see their covers, titles and artists.", then each favorite in order with its 40 px cover, title and artist, or "In Trash. It shows again if you restore it.", and "Move {title} up", "Move {title} down" and "Remove {title}" icon buttons; each change saves at once. Under four, **Add a favorite…** opens "Add a favorite album", whose "Find an album" (DS-115) says "Type a title or artist." until something is typed, then lists the person's albums not yet favorites whose title or artist match, whole titles first, 50 at most; choosing one adds it last.
- **Display name:** saved on blur. While sharing is on, clearing it shows an inline error that keeps the current value.
- **Change sign-in email:** a stepper with three steps:
  1. Enter the new address.
  2. Enter the code sent to the **current** address.
  3. Enter the code sent to the **new** address.

  Then "Done — use {new} to sign in". Cancelling at any step changes nothing.
- **Lost access to your email?** is a link from sign-in and Account to `/help/recovery`. That page explains creator-assisted recovery and shows the support contact address (TS-73). There is no in-app request form.

*As built in TON-77* (Settings → Account, second in the subnav):
- **"Sign-in email"** shows the address and **Change sign-in email**.
- **The stepper** sits in a bordered box headed "Step n of 3":
  1. a "New email address" field and **Continue**;
  2. "Check {current}" with the code field, hinted "We sent a code to your current address, to confirm it's you.", and **Continue**;
  3. "Check {new}", hinted "We sent a code to the new address, to confirm it's yours.", and **Change email**.
- **On steps 2 and 3:** six digits submit by themselves, "Resend code" becomes available after 30 seconds, and **Cancel** is on every step.
- **Refusals** show under the field:
  - "Enter an email address, such as anna@example.com.";
  - "That's already your sign-in email.";
  - "That address belongs to another Tonaris account.";
  - "There's no email change in progress. Start again.";
  - and DS-90's code messages.
- **Done:** "Done — use {new} to sign in." shows under the new address, and the account menu follows.
- **Resuming:** a change in progress resumes at its step after a reload.

*As built in TON-78* (the help page):
- **The link:** "Lost access to your email?" sits under the sign-in email step and beside **Change sign-in email** on Settings → Account.
- **`/help/recovery`** is public, in the sign-in card. It has the heading "Lost access to your email?", explains that the creator can move the account to a new address, and says to write to the `SUPPORT_EMAIL` address (a mailto link) from the address the person uses now. It closes with "Back to sign in".
- **The recovery email's link** opens `/recover/:token`, "Confirm your new sign-in email". The code is filled from the link, under the hint "Confirming moves your Tonaris account to the address this email came to, and signs it out everywhere." After **Confirm** comes "Done — use {email} to sign in." with **Sign in**. Refusals show under the field, such as "This recovery link isn't valid. Ask the creator for a new one."

*As built in TON-143* (Settings → Account's passkeys, between the sign-in email and the Danger zone):
- **"Passkeys"** with the hint "Sign in with your face, fingerprint or screen lock instead of an emailed code. Email codes keep working."
- **The list:** a bordered list, newest first. Each row shows the name, then "Added {date}" in `text.small`, with **Rename** (ghost) and **Remove** (danger).
  - Without passkeys, it says "No passkeys yet."
  - A new passkey is named after its password manager when its model says, such as "Google Password Manager", and "Passkey" otherwise; Apple's never say.
- **Rename** turns the row into a "Passkey name" field with **Save** and **Cancel**; Escape cancels. A blank name is refused with "Give the passkey a name."
- **Remove** acts at once, with no dialog: "Removed {name}. It no longer signs in." A passkey can be added again.
- **Add a passkey** opens the browser's prompt; afterwards "Passkey added." shows, and the account's address gets the notice email. Where the browser has no passkeys, "This browser can't add passkeys." takes its place.
  - A device that has one already: "This device already has a passkey for your account."
- **Confirming it's you:** a session that began more than a day ago first gets a bordered box, "Check {email}", with the code field, hinted "To add a passkey, confirm it's you with the code we sent to your sign-in email."
  - It has **Continue**, "Resend code" after 30 seconds, and **Cancel**.
  - The right code signs this browser in afresh. Then "Confirmed. Now add your passkey." shows over a primary **Add a passkey**, since Safari creates a passkey only right after a tap.

*As built in TON-76* (Settings → Profile):
- **Display name** is a field with the hint "People you share with see this name instead of your email. It's optional until you share."
- **Saving:** a change is saved when the field loses focus, or on Enter, and "Saved." follows. The account menu shows the new name at once, or the email once the name is cleared.
- **While sharing,** clearing it is refused with "People you share with see your display name. Stop sharing to clear it." under the field, and the field shows the saved name again.

**DS-94 Preferences.** Default sort and direction for lists, default sort for folders, default grouping, and default layout. A note explains that remembered per-view choices are kept when defaults change. *(FR-11.7)*

*As built in TON-174:* Folders and Collection also have a default **Layout**, Rows or Grid, starting at Grid.

*As built in TON-35:*
- **Two sections,** with the same segmented controls as View options:
  - **Lists and Unsorted:** sort, direction, grouping and layout;
  - **Folders and Collection:** sort and direction. Folders have a direction too, since Name and Created sort both ways.
- **Each choice is saved at once** to the account, and reaches the person's other sessions.
- **The note:** "Folders, lists and views where you've chosen options in View options keep them when you change these defaults. Choose "Use account defaults" there to follow these again."

*As built in TON-104* (decided with the creator, 30 October 2026): **Links.** A last section, "Links", holds "Open links in" with **Web page** and **App**, and a note: "App opens Spotify, Apple Music, Qobuz and Tidal links in their apps, on every device you use. A link to a service whose app isn't installed won't open." TON-131 added "YouTube Music has no desktop app, so its links open the page." It is saved to the account at once and synced, like the defaults. It starts as Web page. *(FR-06.6)*

*As built in TON-138* (from the creator's manual testing; the creator chose this, 31 October 2026): **Streaming services.** A section after Links lists each service with a switch, all on at first, and a note: "The album panel and New album show link fields only for the services that are on. Links you've already saved still show, and you can paste a link from any service." It is saved to the account at once and synced. A service added later starts on, since the account keeps the services turned off. *(FR-06.3)*

*As built in TON-282* (from the creator's manual testing, 16 November 2026): **the services in the person's order.** The section lists the services in the person's order, each with a handle before its name, and a note: "Drag a service by its handle, or press ⌥↑ or ⌥↓ on its switch, to put the ones you use most first. An album lists its links in this order." The handle drags a service to another place, a line showing where it would land (DS-49); it is for the pointer only, and the keyboard moves a service with ⌥↑ and ⌥↓ on its switch, announced as the views announce moves (DS-83). The order is saved to the account at once and synced. Cards' and rows' links, the "Open in…" chooser (DS-25), the album panel's properties and link fields (DS-46), and New album follow it; guests see the services' own order, and a service added later goes last. *(FR-06.3)*

*As built in TON-298* (from the creator's desktop-app evaluation; the creator chose its place, 18 November 2026): **App.** The last section says how to install Tonaris in the browser at hand, on every device (section 2.2):
- **Chrome or Edge, when they offer it:** "Install Tonaris to open it in its own window, from your Dock, Start menu or home screen." and an **Install Tonaris** button, 40 px tall on a phone, that opens the browser's own prompt. The prompt can be shown once, so the button goes either way and the focus moves to the section's heading. Accepted, the section says "Tonaris is installed. Open it from your apps, like any other."
- **Safari on a Mac:** "Install Tonaris to open it in its own window, from your Dock. In Safari, choose File → Add to Dock."
- **An iPhone or iPad:** "Add Tonaris to your Home Screen to open it full screen, like an app. Tap Share, then Add to Home Screen."
- **Elsewhere,** Chrome without an offer included: "Install Tonaris to open it in its own window, like an app. In Chrome or Edge, choose Install in the address bar or the browser's menu. In Safari on a Mac, choose File → Add to Dock. If Tonaris is installed already, open it from your apps."
- **In the installed app's window:** "You're using Tonaris as an installed app."

**DS-96 Data export** (Settings → Data). *(FR-08.1–FR-08.6)*
- **Explanation:** "A ZIP with a JSON file (complete, for programs and AI tools), a Markdown file (readable outline of your collection) and a README."
- **Included / not included:** a short two-column list (FR-08.3, FR-08.4).
- **The "Download your data" button** has three states:
  - **Preparing:** indeterminate progress and "Preparing your export…", which can be navigated away from; the state persists in Activity.
  - **Ready:** the download starts automatically, with a "Download again" link while it's available.
  - **Failed:** the reason plus **Retry**.

*As built in TON-89* (`apps/web/src/features/export/`):
- **The section** "Download your data" follows Usage in Settings → Data. It shows the explanation as above, then two short lists:
  - **Included:** "Every album, including Unsorted and Trash"; "Your folders and lists, with their descriptions"; "Custom fields and their values"; "Your arrangements and view choices".
  - **Not included:** "Your sign-in email and display name"; "Sharing: invitations, people and links"; "Shared with me, and what others own"; "AI connections"; "Artwork images (their addresses are included)".
- **The button,** **Download your data** (primary), then:
  - **Preparing:** an indeterminate progress bar and "Preparing your export…", the button disabled.
  - **Ready:** the download starts, and "Your export is downloading as {file name}." with a **Download again** link, until the next export or signing out.
  - **Failed:** the reason in danger text, such as the rate limit's, or "Couldn't reach Tonaris. Check your connection and try again.", then **Retry**.
- **Activity isn't used.** The state lives outside the page, so moving to another page keeps it, and the download still starts there. A 5,000-album export takes well under a second.
- **Narrow screens** read "Downloading your data is on the desktop app." (FR-08.1).

**DS-97 Account deletion** (Account → Danger zone). *(FR-11.10, FR-11.11, FR-08.7)*
- A full-height dialog lists the consequences (FR-11.10).
- A **Download your data first** block embeds the DS-96 states.
- To confirm, the user types their sign-in email (paste allowed) and presses **Delete account permanently**.
- A progress state follows, then the user is signed out to a plain "Your account has been deleted" page.
- Failure shows the reason and retry, without claiming partial success.

*As built in TON-79*, with the export block added in TON-89:
- **The Danger zone** is the last section of Settings → Account, under a rule: "Deleting your account removes it and everything in it, for good." with **Delete account** (danger). The creator reads "The creator's account can't be deleted: it runs admissions." instead.
- **The dialog,** "Delete your account?", says "Deleting your account means:" and lists:
  - "Your whole collection is removed permanently, including Unsorted and Trash.";
  - "Your settings, and the shares saved to Shared with me, are removed.";
  - "Everything you share becomes unavailable to everyone, including people with a link.";
  - "Your AI connections are disconnected.";
  - "It can't be undone: nothing goes to Trash, and the account can't be recovered.".
- **How deletion reaches backups** (TS-114, TON-97) follows the list, in secondary text: "Deleted data is removed from the live service immediately and disappears from encrypted backups within 30 days. If we ever restore a backup, your deletion is re-applied before the service reopens."
- **"Download your data first"** (TON-89) follows the list, in a bordered block: "A ZIP of your whole collection, to keep or use elsewhere. Tonaris can't restore it.", then DS-96's button and states.
- **Confirming:** "Type {email} to confirm" enables **Delete account permanently** once the typed email matches, whatever its case. **Cancel** closes it.
- **`/account-deleted`:** "Deleting your account…" with an indeterminate bar, then "Your account has been deleted" and "Everything in it is gone. Thanks for using Tonaris.". A failure reads "Couldn't finish deleting your account" and "Try again to finish it.", with **Retry**.

**DS-98 Usage meter.** Settings → Data shows "48,120 of 50,000 albums · 370 in Trash", with a bar split into active and trashed. *(FR-15.2, FR-15.3)*
- At 95% or more, a quiet notice appears in capture surfaces.
- At the limit, capture shows "You've reached 50,000 albums (including Trash). Permanently delete albums from Trash or remove albums to add more", with links.

*As built in TON-60:*
- **Settings → Data**, under "Usage", reads "2 of 50,000 albums · 1 in Trash" (without the Trash part at zero).
  - A native meter ("Albums used") serves assistive technology; the bar is split into active (`accent.solid`) and trashed (`fg.tertiary`).
  - The note says: "Albums in Trash count until they are deleted permanently. Restoring an album reuses its place."
- **The capture dialog and manual entry** show the usage line from 95%, and the refusal's words at the limit (as an alert). Both have "Open Trash" and "See usage" links.

**DS-100 Creator admin** (`/admin/admissions`, desktop). *(FR-11.6)*
- **Header:** a switch labelled "Accepting new members" (on / paused), with status text.
- **Invite:** an email input.
- **Table columns:** email, status (available / redeemed / revoked / expired), created, expires, email delivery (sending / sent / failed · Resend), and a **Revoke** action.
- **Pausing** shows the note "Existing members keep access; outstanding invitations stay as they are".
- **Recover sign-in email** (on a user's row):
  1. The creator enters the new address and a reason.
  2. Tonaris sends a verification to the new address. The row shows *waiting for verification* until it completes.
  3. A checkbox, "Also disconnect AI connections", is off by default.

  Every recovery is audit-logged. The user list shows only email, display name, and join date, never collection data. *(FR-11.5, TS-73)*

*As built in TON-78* (Admin → Members, a tab beside Admissions):
- **The intro:** "Recover a sign-in email only once you're sure the account is theirs. The new address confirms it before anything changes, and the reason goes in the audit log."
- **The table** has columns Email, Display name, Joined, and Recovery ("Waiting for verification · {new}" or "—").
  - Each row has **Recover sign-in email**.
  - A waiting row also has **Cancel recovery**.
- **The dialog,** "Recover sign-in email", has:
  - "New email address";
  - "Reason", hinted "How you confirmed it's theirs. It goes in the audit log.";
  - "Also disconnect AI connections", off;
  - **Send verification**.
- **Refusals** show in the dialog: the new address isn't an address, is already theirs, or belongs to another account, or the reason is blank.

*As built in TON-74* (Admin → Admissions):
- **Reaching it:** Admin in the account menu, for the creator only, opens `/admin/admissions`. For anyone else, the URL shows "Page not found".
- **The switch,** in a bordered row, reads "Accepting new members". Its status text is "On: people you invite can join." or "Paused: no one can join until you turn this back on." While paused, the note "Existing members keep access; outstanding invitations stay as they are." sits under it.
- **Invite** has a heading and the line "The invitation works once, only for this address, and expires in 14 days." The email input is labelled "Email address to invite", with an Invite button.
  - A refusal keeps the typed address, with the reason under it:
    - "{email} already has a Tonaris account.";
    - "{email} already has an invitation. Resend it, or revoke it to invite them again.";
    - "Enter an email address, such as anna@example.com.".
- **The Invitations table** has columns Email, Status (Available, Redeemed, Revoked, Expired), Created, Expires, and Email delivery (Sending…, Sent, Failed, Not confirmed).
  - **Resend** shows on an available invitation whose email failed or wasn't confirmed. It sends a new link, and the earlier one stops working.
  - **Revoke** shows while an invitation is available.
  - While an email is sending, the page reloads every 2 seconds until the outcome shows.
  - On a narrow window, the table scrolls sideways inside its frame.
  - With none yet, the section reads "No invitations yet."

---

**DS-119 Terms of use, privacy notice and agreement.** *(FR-11.14; as built in TON-131)*
- **`/terms` and `/privacy`:** public, server-rendered pages: the wordmark, then the title in `text.display` ("Terms of use", "Privacy notice") with "Last updated {date}" under it, the text at up to 672 px wide in `fg.secondary` with `text.title` section headings, and a foot with the other page and "Back to Tonaris". The support address comes from `SUPPORT_EMAIL`, as on `/help/recovery`.
- **Where they're linked:** "Terms · Privacy" under the sign-in card (DS-90) and on the guest page's foot (DS-72), "Terms of use" and "Privacy notice" in the account menu, before Sign out, each opening a new tab, and the join line (DS-91).
- **The agreement screen,** in the sign-in frame, shown instead of the workspace while the member hasn't agreed to the current version: "Tonaris has terms and a privacy notice", then "They say what you agree to when you use Tonaris, what it keeps about you, and that it uses YouTube API Services to identify YouTube Music links. Read the Terms of use and the Privacy notice.", the names linking their pages in a new tab. **Agree and continue** opens the collection; **Sign out** signs out and removes the browser's copy. A failure shows its sentence above the buttons.
- **The texts** are in the repository (`apps/web/src/features/legal/texts.tsx`); a change to either is a new version, which shows the screen to every member again.
- *As built in TON-144:* the privacy notice has **The feedback board**, after the services Tonaris runs on: the board runs on Fider, receives the display name and email of someone who signs in to it with Tonaris, shows what they post with their name, and keeps it when the Tonaris account is deleted. That was the version of 2 November 2026.

**DS-120 Landing page** (`/welcome`, server-rendered). *(Section 1; as built in TON-155)*

The creator chose direction 1, "in the app's clothes", refined, from sketches on 1 November 2026: the app's dark tokens, DS-13's landing sizes, and pictures of the app drawn from its own parts. A signed-out visit to `/` arrives here (DS-32).
- **Title and preview:** "Your albums, organized your way · Tonaris", with a description and Open Graph title and description. No preview image.
- **The header,** sticky, `bg.app` at 85% with a blur and `border.subtle` under it: the wordmark; from 768 px the links How it works, Features, AI agents and On your phone, which scroll to their sections; and **Sign in** (secondary, 44 px tall on phones), to `/sign-in`.
- **The hero,** centred: a pill "Invitation-only for now" with an `accent.solid` dot; "Your albums, organized your way" (`text.hero`); "Paste a link from your streaming service and Tonaris fills in the rest. Folders as deep as you like, AI agents that lend a hand, sharing on your terms, and an export that is always yours." (`text.lead`); **Sign in** (primary) and **See how it works** (secondary); then "Paste links from" and the five services' names.
- **The workspace picture,** framed in `bg.panel` with a large shadow: the sidebar (wordmark, account, Search, Add album, the tree with Moods › Late night selected, Unsorted, Shared with me, Trash), the list Late night grouped into Album, EP and Live with 36 px rows (title with artwork, artist, year, services), and Field Notes in the inspector (artwork, Open in, custom fields, lists). Below 1024 px the inspector goes, below 768 px the sidebar, below 640 px the artist; services show from 1280 px.
- **How it works** ("Paste a link. Tonaris does the typing."), four cards, each a picture, a number, a title and a line: Paste a link (the Add album box), It fills itself in (an album filled in from MusicBrainz), File it away (Add to list with two lists checked), Play it where you listen (the Open in… menu).
- **What sets it apart** ("Made for collections that outgrew the Library tab"): two large cards, Folders within folders, and lists (a tree five levels deep, and an album in three lists) and Your AI agents, through MCP (a chat that makes a list, then an approval card "Move 2 albums to Trash" with Decline and Approve); then three cards, Share a folder or a list (the share dialog), Your data stays yours (the export's ZIP) and Fast, quiet, keyboard-first (search finding an album and a list).
- **On your phone** ("Your collection, in your pocket"): browsing, search, opening albums, approving agents' requests, and the Home Screen; beside it a phone showing Late night and an approval request.
- **A short row:** custom fields, live on every device, 30 days of Trash, no passwords.
- **The close:** the mark in `accent.solid`, "Your collection, the way you think about it", what invitation-only means, and **Sign in**. The footer: the wordmark, "Album details from MusicBrainz and the Cover Art Archive. The albums on this page are invented.", and Terms · Privacy.
- **Pictures** are `role="img"` with a sentence each, so screen readers hear what they show rather than the mock's text. They carry no `style` attributes (TS-101's CSP) and no state.
- **Invented albums:** ten, with names and artists made up for the page, because the Cover Art Archive's images are copyrighted by their owners. Their covers are the creator's choice, set 1, "Label series": inline SVG in one house style, a flat ground, one geometric motif, the artist and title in Inter at the top left and a catalogue number (TN 001–010) in the mono stack, with a fine grain from 64 px. The colors are the artwork's own (DS-04).
- **Wordmarks that lead here:** the sign-in frame's on pages for signed-out visitors (DS-90) and the guest page's (DS-72).

*As built in TON-176* (7 November 2026): **the pictures show the app as it looks after TON-167 to TON-175.**
- **The workspace picture:** Late night is a grid of covers, sorted by year as a list is at first. Covers have their edge and shadow, the EPs and the live album have their labels, and Blue Hour Sessions is open, with the accent's ring and its title on the accent. The sidebar's folders and lists are in their colors, with guide lines and the round avatar. Blue Hour Sessions is in the panel, with its cover's wash, the sections Links, Custom fields and Lists (tinted chips), and Properties. The picture is 680 px tall from 1024 px wide, so Properties shows.
- **Folders within folders:** the tree is in colors with guide lines, and the selected folder Japanese's folder and list show as cards with their covers fanned (from 640 px). Static Bloom's list chips are tinted.
- **Steps and features:** the Add album box's field is filled and has the focus ring. Open in… is a frosted popover over Field Notes' cover. The share link's field is filled, and search is frosted, its list in its color.
- **Every cover** has the faint edge, and covers on cards and in the panel are raised, as in the app (DS-22).

*As built in TON-185* (from the creator's manual testing, 9 November 2026): **a signed-in visitor is offered Open Tonaris.** Signed-in people reach the page through the guest page's wordmark, links passed on, or to look at it, and Sign in gave them the email form again.
- **The server's page stays the same for everyone,** with Sign in, so crawlers, link previews and caching are unaffected.
- **Once the browser learns the visitor is signed in** (`GET /v1/me`, as the workspace asks), the header's, the hero's and the close's Sign in become **Open Tonaris**, to `/` and so to the last view. The close reads "Tonaris is invitation-only for now. You're signed in, so your collection is one click away." Until the answer comes, a signed-in visitor sees Sign in for a moment.

**DS-122 Help** (`/help`, `/help/{section}/{page}`, server-rendered). *(FR-16; decided with the creator 21 November 2026 from the variants canvas TON-307: picks 1A, 2A, 3A with 3C, 4A, 5A with 5C, and 6A)*
- **The frame:** a "Skip to content" link first; then the sticky header, as the landing page's (DS-120): the wordmark, which leads to `/welcome`, "Help" in `text.brand` at medium weight, which leads to Help's home, and Sign in, or Open Tonaris once the browser learns the visitor is signed in (TON-185). The footer has the wordmark and Terms · Privacy.
- **The contents (2A):** on a computer, a 256 px sidebar with "Help home" and every section that has pages, each a disclosure with its color's square (the folder colors, DS-27); the current section starts open and the current page is marked `bg.selected`. The keyboard moves through it as through the tree (DS-27): ↑ and ↓ between rows, → opens a section, ← closes it or goes up to it, Home and End. On a phone (5A), the header's Contents button opens them in a bottom sheet (DS-110), which closes on a choice.
- **The home (1A):** no sidebar. "Tonaris Help" in `text.headline`, a line on what Help is for, then "New here?" with What Tonaris is and Your first ten minutes as two cards, then "Browse by topic": each section as a tile with its icon in its color and its first three pages, "{n} more" for the rest. A search field sits under the line on what Help is for (TON-314).
- **A page (2A):** the section's name in its color, the title in `text.display`, the one-sentence answer in `text.lead`, and "Needs a computer" with a monitor icon where the page's tasks need one. The page reads at up to 680 px in `text.body`, `fg.secondary`; section headings are `text.page`, lower ones `text.title`, each with a link to itself on hover and focus. From 1280 px, "On this page" sits on the right with the page's sections, marking the one in view. Related pages, then Previous and Next in reading order, close it.
- **Its parts (4A, quiet):** a numbered list is steps, each number in an `accent.soft` circle; bold is a label in the app. A step with a key names it beside the mouse action, "or press L", as keycaps the reader's computer names: ⌘, ⌥, ⇧ and ⌫ on a Mac, Ctrl, Alt, Shift and Backspace elsewhere (the server renders a Mac's). Screen readers hear each key's name. Notes sit on `bg.panel` with an icon: a tip (amber lightbulb), On a phone (pink), more to know (blue), and what can't be undone (danger, on its tint). Pictures (FR-16.3) sit in a framed box at the size they were taken for, with a sentence for screen readers and a caption. Two choices can sit side by side.
- **An address that isn't a page** answers 404 with "This page isn't in Help" and a way back to its home.

*As built in TON-313:* **Keyboard shortcuts (6A)** shows the app's own shortcut list (`shortcutReference`, as the `?` sheet does): first "Learn these first", eight keys as large keycaps on cards, then each group as a card of actions and keys. Keys pressed together sit side by side, the Go to keys read "G then H", and other pairs "↑ or ↓". A command with no key reads "No key; find it with ⌘K". A Mac and Windows and Linux switch, two native radios (the design system's segmented control writes `style` attributes, which the CSP refuses in server-rendered HTML), starts from the reader's computer. Print leaves out the header, the contents, On this page, Related, and Previous and Next.

*As built in TON-314:* **Search (3A, 3C, 5C; FR-16.4)** is a palette over the page, as the app's (DS-75): 640 px, frosted, near the top. The header's field-like Search Help button with its ⌘K keycaps opens it, as do the home's field (typing there carries on in the palette), ⌘K and /, anywhere in Help. On a phone the header has a search icon, and the palette fills the screen with Cancel.
- **Empty,** it lists "Often asked", five pages, then "Your recent searches", the last five that led to a page, on this device.
- **As the reader types,** results come grouped by page, best first: the page's title in `fg.primary` beside its section's color square and name, then up to three of its sections, each with its heading and two lines of what it says, the matching words marked in the accent at 30%. Above them, "Showing results for “spotify”." when a typo was read as a word, and "Also looked for: list." when Tonaris's words were searched too, on `accent.soft`. A word Help doesn't use may get "Did you mean" with a spelling, first in the list. "Nothing matches “{q}”." when nothing does, with "Or try": Questions and answers and Get in touch (TON-321).
- **↑ ↓ move, Enter opens,** ⌘K or Esc closes; the footer names the keys and offers "All results on a page →".
- **A result** opens its page at its section, with the reader's words marked in its text (Tonaris's words for them, when the reader's don't appear), until they leave the page.
- **The results page** `/help/search?q=` (3C) has the field and Search, "{n} results for “{q}”", the same notes, then every section found: its section › page, its heading as a link, and its snippet. Finding nothing, it says "Nothing matches “{q}”", "Did you mean", and offers Questions and answers, All of Help by topic, and the feedback board.

*As built in TON-315:* **The ways in (FR-16.5).** Help sits in the landing page's header at every width, before Sign in, and in its footer; the footer links under the sign-in card and on shared pages read Terms · Privacy · Help. In the workspace, each opens in a new tab: Help in the account menu (DS-31), after Keyboard shortcuts, on phones too; Open help in ⌘K (DS-75), a command with no key; and, after a search's results and commands, a Help group with "Search help for '{q}'", which opens Help's results page; "No results for '{q}'." still shows above it. The `?` sheet (DS-78) ends "To print them, or to see how anything works, open Help.", to Help's Keyboard shortcuts; its title takes the focus, so it opens at the top.
- **"Learn more"** in `accent.solid`, underlined at 40% and fully on hover, as Help's own links (so it stands apart from its sentence by more than color), where people hesitate: after the sharing dialog's description (Ways to share), beside "Decide later" in "Which album is this?" (When Tonaris asks you to choose), beside New field (Custom fields), after Connected clients' line (Choose what the agent may do), after Download your data's line (Export), after Trash's empty-state sentence (Get something back from Trash), at the foot of Activity when anything is listed (When an edit doesn't save), and beside the first-run actions of an empty collection (Your first ten minutes). A screen reader hears "Learn more about {topic}, in a new tab".

## 15. States, copy, and mobile

**DS-105 Empty states.** One sentence and one action. *(FR-01.9, FR-12)*

| View | Copy | Action |
| --- | --- | --- |
| Root (first run) | "Start your collection — paste an album link or create a list." | New list |
| List | "No albums yet. Paste a Spotify, Apple Music, Qobuz, Tidal or YouTube Music link." | Add album |
| Unsorted | "Albums that aren't in any list show up here." | — |
| Shared with me | "Collections people share with you appear here." | — |
| Trash | "Nothing in Trash. Deleted items stay here for 30 days." | — |
| Search | "No folders, lists, artists or albums match "{q}"." | — |

*As built in TON-33*, until the rows (TON-34):
- **Each view summarizes what it holds,** e.g. "2 folders and lists" or "12 albums".
- **An empty folder** reads "This folder is empty." · New list.
- **A list's** Add album waits for capture and manual entry (M3, TON-38).

The root's first-run state also offers a secondary action, "Connect an AI assistant", which links to Settings → Connections. *As built in TON-75:* a ghost link beside New list.

**DS-106 Loading.** *(Q-01)*
- **First load:** a shell skeleton (sidebar, header, rows) until the collection snapshot is ready.
- **After that:** no spinners or skeletons for navigation within loaded data.
- **Guest pages** are server-rendered with content.
- **Artwork** shows the fallback tile, then fades in (DS-23).
- **Lists of 100 rows or more** are virtualized, with a fixed row height and overscan for smooth scrolling.

**DS-107 Copy tone.** Plain, specific, blameless, and action-first. Sentence case, no exclamation marks. Name the thing and offer one way forward. Use "Couldn't…", not "Error:"; never use "Oops". *(FR-13.1)*

| Situation | Copy |
| --- | --- |
| Unsupported link | "This doesn't look like a Spotify, Apple Music, Qobuz, Tidal or YouTube Music album or track link." · Enter manually |
| Tidal track link | "Tonaris can't tell which album this Tidal track is on. Enter the album — the link is kept." · Enter manually |
| Lookup failed | "Couldn't reach Apple Music. Your link is saved here — try again or enter details manually." |
| Not permitted | "You can view this shared list but not change it." |
| Name taken | "'Favorites' already exists in Metal. Choose another name." |
| Service can't open | "Couldn't open Qobuz or its website for this album." |

*As built in TON-32:*
- **Name taken.** The server refuses a taken name with this copy, or "'Favorites' already exists at the top level. Choose another name." at the root.
- **Without the server's explanation,** a failure shows its code's sentence, e.g.:
  - "You're signed out. Sign in again to save this change.";
  - "Too many changes at once. Wait a moment, then retry.";
  - "Tonaris couldn't save this change. Try again."

  The sentences live in `describe.ts`, one for every error code.

**DS-108 Toasts.**
- Shown bottom-right, at most 3 visible.
- Durations: info 4s, undo 8s. Failures, conflicts, and anything needing a decision persist until dismissed.
- Toasts pause on hover or focus, and are reachable with F6 and from Activity.

*As built in TON-32:*
- **One API.** Features raise toasts through `useNotify()`, which knows three kinds:
  - **information**, gone after 4 s;
  - **undo**, gone after 8 s. Its **Undo** undoes and closes it;
  - **problem**, which stays until closed and is announced as an alert.
- **Reachable from Activity.** Only problems persist, and what each reports (a failure, a conflict, a batch report) is always in Activity.

*As built in TON-129:* a fourth kind, **notice**, for news from someone else with a way to it, such as a new invitation (DS-66). It stays 8 s, like Undo, so there's time to take its action, which closes it. It is polite, like information.

*(FR-13.3)*

**DS-110 Mobile web** (below 768px; iOS Safari, Android Chrome). *(Section 2.2, X-04, FR-05.2, FR-06.5, FR-12.2)*
- **Navigation:** drill-down. A top bar has Back, the title, Search, and Account. The root screen lists Collection containers, then Unsorted and Shared with me.
- **Trash, Settings → Custom fields, sharing management, and admin** are not shown on mobile.
- **Album rows** are 56px with 44px artwork. Tapping one opens a read-only detail sheet with Open buttons for each service.
- **View options** open in a bottom sheet: sort, direction, grouping, layout. There is no rearranging; manual order is displayed as saved.
- **Approval pages** (DS-87) and sign-in are fully supported.
- Safe-area insets are respected, inputs use 16px text, and the touch target minimum is 44px.

*As built in TON-103* (below 768 px):
- **The top bar** is each view's header: Back, "Back to {view above}", then the name, the view's own controls, **Search** and an Account button.
  - Back goes to a folder's or list's parent, or to Collection. In a share it goes to the folder above, then to Shared with me.
  - The account menu holds Settings and Sign out, without Admin or Keyboard shortcuts. *Since TON-144,* it also has Feedback and ideas (DS-31).
- **The root screen** lists the collection's folders and lists, then, pinned below them, **Unsorted** with its count and **Shared with me**.
- **Rows:**
  - album rows are 56 px, with 44 px artwork, the title over the artist, the year, and the status with Open;
  - folder and list rows are 48 px, with their count;
  - nothing scrolls sideways.
- **An album** opens in a sheet from the bottom, 92% of the screen tall, with Close focused. It's read-only, since phones are always in Viewing mode. Its links read "Open in {service}".
- **View options** open in a bottom sheet with the same choices, from an icon button named "View options".
- **Desktop only:**
  - "Trash is on the desktop app.", "Setting up custom fields is on the desktop app." and "Admin is on the desktop app.";
  - Settings' row leaves out Custom fields, and scrolls sideways if it must.
- **A shared view's** "View only · Shared by {owner}" moves under the top bar.

*As built in TON-134* (from the creator's manual testing; the creator chose this, 31 October 2026): **a phone's Collection screen switches between Mine and Shared.**
- **The switch:** "Mine | Shared · {n}", full width under the top bar, 44 px tall (`SegmentedControl`'s `touch` size).
- **Mine** lists the person's folders and lists, with Unsorted pinned below. The bottom's "Shared with me" link is gone.
- **Shared** lists pending invitations first, as one row ("1 invitation") to the inbox. Then each shared folder or list, by name, with the owner after it in `fg.tertiary`; one that can't be opened is dimmed and reads "No longer available". With nothing shared: "Nothing is shared with you yet. Invitations you accept and links you add show here." The top bar has no View options there.
- **Where the choice lives:** the address (`/c?show=shared`), or else the side last chosen on the device. A shared view's Back from its top returns to Collection on Shared.

*Fixed in TON-135* (from the creator's manual testing, 31 October 2026): **the top bar is sticky and opaque** (`bg.app`). Installed on an iPhone with iOS 26, Home Screen apps blur their top edge, Liquid Glass's edge effect, over the status bar and about 40 pt below it, which shaded and blurred the top bar. Reports from other apps describe WebKit skipping the effect when a fixed or sticky bar of one solid colour, nearly full width, covers the top edge, and taking its colour for the status bar. The phone tests check the bar stays so; a real iPhone is the check of the fix.

*Fixed in TON-139* (from the creator's manual testing, 31 October 2026): **pull to refresh in an iPhone Home Screen app.** iOS gives such apps no toolbar and no pull to refresh of their own, so pulling down did nothing, while Android's installed app reloads. Now, in that app only (`navigator.standalone`), a finger pulling down from the top of a view brings a round spinner after it, below the top bar, turning as it comes. Letting go once it has come 64 px (a pull of 128 px) reloads the page, with the spinner turning; less springs it back. A touch in a dialog, the album sheet or a field, or on a view scrolled away from its top, pulls nothing. Safari and Android keep their own.

*Fixed in TON-152* (from the creator's manual testing, 1 November 2026): **the phone's account menu is 224 px wide, with 44 px items.** A menu takes its trigger's width unless it sets its own, and the top bar's Account button is 44 px, so the menu was at its 128 px minimum: "Feedback and ideas", "Terms of use" and "Privacy notice" wrapped onto two lines and ran into the items below. Each item is now one line and a 44 px target. A phone test checks both.

*As built in TON-153* (from the creator's manual testing; the creator chose this, 1 November 2026): **two or more levels down, the top bar's name opens the path.** Back climbs one level at a time, and a phone had no other way to the top, which the desktop's breadcrumbs and logo give.
- **The name** gets a chevron in `fg.tertiary` and becomes a button. Tapping it opens a menu, "Path", of the views above: Collection, with the Library icon, then each folder down to the one Back goes to. Choosing one goes there.
- **One level down** the name stays plain, since the menu would only repeat Back.
- **In a share**, Collection opens on Shared (TON-134), then come the share's folders above.
- **Items are 44 px.** Phone menus have a `touch` size, which the account menu (TON-152) uses too.
- The creator chose this over a Home button in the top bar, a breadcrumb row under it, or a long press on Back.

*Fixed in TON-156* (from the creator's manual testing, 2 November 2026): **a long folder or list name ends in an ellipsis before its count.** The name kept its full width so that a description after it would give way first (TON-54), but with no description nothing limited it, and it ran under the count, "2 folders and lists". A phone's count column is only as wide as its text, so it showed there first. Now the name keeps its width only when a description follows it. A phone test checks a long name.

*As built in TON-184* (from the creator's manual testing on Android; the creator proposed it, 9 November 2026): **a phone's folder and list rows put the count under the name.** The count's column, as wide as "22 folders and lists", took almost half the screen and cut names like "Независимая сцена …" short.
- **Two lines, 56 px,** the height of album rows. The first has the icon, now 20 px, the name and its save state, across the full width. The second has the count in `text.small` `fg.tertiary`, then " · " and a description's first line, which no longer follows the name.
- **One cell, all of it the link,** so a tap anywhere on the row opens it, the count included. The link is named by its name and described by the second line.
- Desktop rows and cards don't change. A phone test checks a long name's row: 56 px, the name to the row's edge with an ellipsis, and the count under it.

*As built in TON-115:* **installable.** `/manifest.webmanifest` names the app "Tonaris", starts at `/c`, displays `standalone`, and gives `bg.app`'s color as its background and theme, with TON-114's icons: 192 and 512 px, and a maskable 512 px.
- *Since TON-218:* the manifest and the `theme-color` meta are `#0a0d16`, `bg.app` since TON-167's indigo tint; a token test holds both to it, so Android's status bar matches the app.
- *Since TON-218:* **the palette on a phone** offers only going somewhere, View options and Open in…; edit commands aren't there, and their shortcuts answer "Edit on a computer" (X-04).
- **Android Chrome** offers "Install app" in its menu, and the installed app opens without browser chrome.
- **iOS** uses the square `apple-touch-icon` for Add to Home Screen, and `apple-mobile-web-app-capable` opens it full screen, with a black status bar above the top bar.
- **No offline launch:** there is no service worker, so opening the app needs a connection, as section 2.3 says. Signed out, it opens on sign-in.
- *Since TON-298:* **on a computer,** Chrome and Edge find nothing missing to install it, and Safari's Add to Dock opens it in its own window, with its own Dock icon. Settings → Preferences says how (DS-94).
- *Since TON-298:* **a link goes to the open window.** The manifest's `launch_handler` is `focus-existing`, then `auto`. When Chrome or Edge opens a Tonaris link in the installed app, they bring its open window forward rather than open another, and the window goes to the link without reloading, so typed text and the sync stream stay. It stays put for the link it's already on.

**DS-123 Home Screen banner** *(section 2.2; decided with the creator 22 November 2026, as built in TON-323)*. On an iPhone or iPad, outside the installed app, the landing page (DS-120) and the workspace suggest adding Tonaris to the Home Screen. Guests' shared pages, sign-in, Help and the legal pages don't. iOS gives pages no install prompt, so Install shows the steps.
- **The banner:** fixed 12 px above the bottom and in from the sides, at most 416 px wide and centred; `bg.raised`, `border.subtle`, a 16 px radius and the floating shadow. Tonaris's 40 px icon, "Install Tonaris" over "Open it from your Home Screen, like an app.", a primary **Install** and **×** ("Close"), both 44 px tall. It slides up in 200 ms, only fading under reduced motion (DS-17). It's a landmark, "Install Tonaris".
- **Room under it:** while it shows, the workspace's main pane, the album panel from 768 px and the landing page end 96 px early, so it covers nothing. On a phone the album sheet, dialogs and toasts go over it.
- **Install** opens a sheet, a bottom sheet on a phone (DS-110), titled "Install Tonaris": "Add it to your Home Screen, and it opens full screen, like an app.", then three steps: "Tap **Share** (its icon). If you don't see it, tap **⋯** beside the address first.", "Tap **Add to Home Screen**." over a picture of that row in `accent.fill` between "Find on Page" and "Markup", blurred, and "Leave **Open as Web App** on, and tap **Add**." In the workspace it adds "The installed app has its own sign-in, so you'll sign in once more there." It ends, over a rule, with "No Add to Home Screen? Copy the link and open it in Safari." and a secondary **Copy link**, for an app's browser that looks like Safari.
- **In an app's built-in browser** (Threads, Instagram, Facebook and others that name themselves, or a page with no Safari in its user agent), the sheet is "Open Tonaris in Safari": "This app's browser can't add Tonaris to your Home Screen. Copy the link, open it in Safari, and tap Install there.", a primary **Copy link**, and "Or look for Open in Safari, or Open in browser, in this app's ⋯ menu."
- **Copy link** copies the page's address and reads **Link copied**. If the browser refuses, "Couldn't copy it. Select the address, and copy it from there:" and the address in a field.
- **×** closes it for good on the device, on the landing page and in the app alike. Preferences (DS-94) and Help still say how.
- **Android and computers** show none: Chrome shows its own install hint on Android (TON-298).

---

## 16. Accessibility and perceived performance

**DS-115 Accessibility baseline: WCAG 2.2 AA.** *(Q-02)*
- **Focus ring:** 2px `accent.solid` with a 2px offset on every interactive element. Mouse clicks show none, using `:focus-visible`.
- **Patterns:** the sidebar uses the ARIA tree; collections use `grid` with `aria-rowcount` and `aria-rowindex` under virtualization. Dialogs trap focus and return it to the trigger. The palette follows the combobox/listbox pattern.
- **Every drag has a keyboard path** (DS-49).
- **Status is never color-only:** states always combine an icon and text.
- **Reduced motion** is honored (DS-17).
- **Screen-reader walkthroughs** cover guest pages, failure states, and approval pages.

*Fixed in TON-34:* the focus ring never showed, from TON-7 on.
- **The cause.** Tailwind v4's `outline-none` sets the outline style to `none`, and `focus-visible:outline-2` inherits that style.
- **The fix.** Every ring now adds `focus-visible:outline-solid`.
- **The guard.** A browser test checks a keyboard-focused button and a focused card. axe doesn't check focus visibility.

*Walked through in TON-93* (checklist and results: `docs/accessibility-walkthrough.md`):
- **Automated, by keyboard alone** (`apps/web/e2e/walkthrough.e2e.ts`). Every page of the workspace, Admin, sign-in, the guest page, the failure pages, and the consent and approval pages pass:
  - axe finds nothing;
  - every Tab stop has a name and shows the ring;
  - focus never goes round a page;
  - modal dialogs keep focus, popovers let it go on, and both return it on Escape.
- **What it found, now fixed:**
  - **Missing rings.** Plain links showed only the browser's default ring, the sidebar's resize handle only a tint, and the palette's field none. The base layer now gives the ring to anything that draws none of its own.
  - **The approval page's scope parts** were `<details>`, whose `<summary>` Safari exposes without a role. They're now buttons with `aria-expanded`.
- **Screen readers:** VoiceOver, NVDA and TalkBack follow the checklist on real devices, the creator's.

**DS-118 Perceived speed.** *(Q-01, FR-09.3)*
- Apply locally first (DS-01).
- Keep the command palette and inspector open-time imperceptible, with no network on open.
- Fix artwork and row sizes so nothing shifts layout.
- Prefetch guest and SSR routes on hover.
- Never block input on a save.

The tech spec sets the measurable targets (Q-01, pending approval).

---

## 17. Design decisions log

No design questions are open. The creator settled these on 17 October 2026, rows 10 and 11 on 18 October 2026, row 12 on 1 November 2026, and row 13 on 7 November 2026. Row 7 was confirmed on 14 November 2026:

| # | Question | Decision |
| --- | --- | --- |
| 1 | Accent hue (DS-12) | Violet-indigo, OKLCH 0.66 0.17 275 |
| 2 | Grid layout (DS-40) | Rows and Grid both ship in v1, built together from the start |
| 3 | Custom-field columns in album rows | After v1. In v1, field values appear in the inspector only |
| 4 | First-time default sort for lists and Unsorted (DS-44) | Chronological, ascending |
| 5 | Approval pages on mobile (DS-87) | Yes, fully usable |
| 6 | Lost-email recovery (DS-93, DS-100) | A help page with a contact address; the creator performs the recovery from Admin |
| 7 | Link-preview artwork (DS-72) | Text-only. First until G1 cleared artwork use; G1 closed on 21 October 2026, and on 14 November 2026 the creator decided to keep previews text-only (TON-224) |
| 8 | Wordmark and app icon (DS-19) | A simple text wordmark beside the mark, a disc on a compact CD player (TON-154, 1 November 2026; after TON-114's temporary one) |
| 9 | Typed confirmation for account deletion (DS-97) | The user types their sign-in email |
| 10 | Input borders below 3:1 (DS-12, DS-14), 18 Oct 2026 | Raise `border.strong` to 0.52, reaching 3:1 on every surface |
| 11 | Primary button labels below 4.5:1 on the accent (DS-12, DS-14), 18 Oct 2026 | New `accent.fill` (0.54 0.17 275) behind near-white `fg.on-accent` labels; `accent.solid` stays for focus and selection |
| 12 | A landing page (DS-120), 1 Nov 2026 | Direction 1, "in the app's clothes", refined, with invented albums in cover set 1, "Label series"; at `/welcome`, where signed-out visits to `/` arrive, and `/sign-in` back to just the card |
| 13 | Input borders at rest below 3:1 (DS-14), 7 Nov 2026 | Filled fields with a faint edge (TON-168's 4A): 3:1 under the pointer, told apart at rest by fill, label and place |
| 14 | Help's look (DS-122), 21 Nov 2026 | From TON-307's canvas: a search-first home with topic tiles (1A), pages in three columns (2A), search as a palette with a results page (3A, 3C), quiet parts with each step's key (4A), a phone top bar (5A, 5C), and the shortcuts as cards by topic (6A) |
| 15 | Suggesting the install on an iPhone (DS-123), 22 Nov 2026 | A banner on the landing page and in the app, on iPhone and iPad only; × closes it for good on the device |

New questions are added here as **Open (design)** rows.

## 18. Traceability

| PRD area | Design decisions |
| --- | --- |
| Section 1 Purpose and users | DS-120 |
| FR-01 Lists, folders, Unsorted, Trash | DS-27, DS-31, DS-41–DS-45, DS-49–DS-51, DS-55–DS-57 |
| FR-02 Capture | DS-47, DS-48, DS-84 |
| FR-03 Metadata and custom fields | DS-24, DS-26, DS-46, DS-60 |
| FR-04 Modes | DS-45 |
| FR-05 Sorting, grouping, manual order | DS-24, DS-42–DS-44, DS-49, DS-51, DS-94 |
| FR-06 Service links | DS-25, DS-46 |
| FR-07 Sharing | DS-65–DS-70, DS-72 |
| FR-08 Data export | DS-96, DS-97 |
| FR-09 Synchronization | DS-80–DS-83 |
| FR-10 MCP | DS-85–DS-87 |
| FR-11 Accounts and settings | DS-90–DS-94, DS-97, DS-100, DS-119 |
| FR-12 Search | DS-75 |
| FR-13 Errors and outcomes | DS-80, DS-84, DS-107, DS-108 |
| FR-14 Album deletion and recovery | DS-50, DS-56 |
| FR-15 Capacity | DS-98 |
| FR-16 Help | DS-122 |
| Q-01 Performance | DS-01, DS-106, DS-118 |
| Q-02 Accessibility | DS-03, DS-14, DS-17, DS-27, DS-49, DS-83, DS-115 |
| Q-10 Experience direction | DS-04, DS-10–DS-20 |
| X-04 Device scope | DS-07, DS-45, DS-110, DS-123 |
| X-07 Confirmations | DS-05, DS-28, DS-50, DS-57 |
*As built in TON-175:* **Color…** joins the folder and list commands. It has no key of its own, so the palette shows none beside it and doesn't announce a shortcut, and the reference lists it without keys (DS-78). It opens the Color dialog for the focused folder or list (DS-27).

*As built in TON-306:* **Icon…** follows Color… among the folder and list commands, also without a key of its own. It opens the icon picker for the focused folder or list (DS-27).

