// Folder and list icons (DS-27, TON-306): one of a fixed set in place of the folder or list glyph, or none. Unlike a
// color, an icon shows on its own folder or list only. The ⋯ menu's Icon… and ⌘K's Icon… open this file's picker.
// It suggests first (TON-333): the folder's name and where it sits say what it is about, and the guide
// (`icon-guide.ts`) which icons suit that. Typing searches the guide and the icons; the rest are browsed by genre.
// Choosing is an edit, so it switches to Editing first (DS-45), and waits offline like any (DS-81).

import { sent } from "@/client/sync/writer";
import { useSyncClient } from "@/features/sync/sync-provider";
import { Search } from "lucide-react";
import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import type { Container, ContainerIconName } from "@tonaris/domain";
import { Button } from "@tonaris/ui/components/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@tonaris/ui/components/dialog";
import { Input } from "@tonaris/ui/components/input";
import { Select } from "@tonaris/ui/components/select";
import { cn } from "@tonaris/ui/lib/utils";

import { useCollectionDialogs } from "./collection-dialogs";
import { useMode } from "./collection-mode";
import { iconKinds, iconName } from "./container-glyphs";
import { effectiveColor } from "./container-palette";
import { useCollectionData } from "./data";
import {
  findIcons,
  guideFor,
  iconsOn,
  shelves,
  suggestionsOf,
  suitsOf,
  type Shelf,
} from "./icon-guide";
import { ContainerIcon } from "./icons";
import { ancestorsOf, siblingsOf, type Tree } from "./tree";

/** Sets a folder's or list's icon, null for none, switching to Editing first (DS-45). */
export function useSetIcon() {
  const client = useSyncClient();
  const { enterEditing } = useMode();
  return useCallback(
    (id: string, icon: ContainerIconName | null) => {
      if (!client?.containers.has(id)) return;
      enterEditing();
      sent(
        client.containers.update(id, (draft) => {
          draft.icon = icon;
        }),
      );
    },
    [client, enterEditing],
  );
}

type Box = { left: number; top: number; width: number };

/**
 * Where an arrow, Home or End moves from `at` among the icons, laid out as `boxes`; undefined for any other key. Up and
 * down go to the nearest icon of the next row, whatever its section's columns. Up from the first row gives -1: the
 * search field above.
 */
export function movedTo(key: string, at: number, boxes: readonly Box[]): number | undefined {
  const from = boxes[at];
  if (!from) return undefined;
  const last = boxes.length - 1;
  switch (key) {
    case "ArrowRight":
      return Math.min(at + 1, last);
    case "ArrowLeft":
      return Math.max(at - 1, 0);
    case "ArrowDown":
      return nearest(from, boxes, 1) ?? at;
    case "ArrowUp":
      return nearest(from, boxes, -1) ?? -1;
    case "Home":
      return 0;
    case "End":
      return last;
    default:
      return undefined;
  }
}

const centre = ({ left, width }: Box) => left + width / 2;

/** The icon nearest to `from` sideways in the closest row below it (1) or above it (-1). */
function nearest(from: Box, boxes: readonly Box[], way: 1 | -1): number | undefined {
  let best: number | undefined;
  let bestDistance: [down: number, aside: number] = [Infinity, Infinity];
  boxes.forEach((box, index) => {
    const down = (box.top - from.top) * way;
    const aside = Math.abs(centre(box) - centre(from));
    if (down < 1) return;
    if (down < bestDistance[0] || (down === bestDistance[0] && aside < bestDistance[1])) {
      best = index;
      bestDistance = [down, aside];
    }
  });
  return best;
}

/** The icons a folder's or list's neighbors and its own folder have, each with the name of one that has it. */
function usedNear(tree: Tree, item: Container): ReadonlyMap<ContainerIconName, string> {
  const parent = item.parentId === null ? undefined : tree.byId.get(item.parentId);
  const near = [...(parent ? [parent] : []), ...siblingsOf(tree, item.parentId)];
  return new Map(
    near.flatMap(({ id, icon, name }) => (icon !== null && id !== item.id ? [[icon, name]] : [])),
  );
}

/** The Icon… picker; choosing an icon sets it and closes. */
export function IconDialog() {
  const { choosingIcon, endIcon } = useCollectionDialogs();
  const { tree } = useCollectionData();
  const item = choosingIcon === undefined ? undefined : tree.byId.get(choosingIcon);
  return (
    <Dialog
      open={item !== undefined}
      onOpenChange={(open) => {
        if (!open) endIcon();
      }}
    >
      {item && <IconPicker key={item.id} item={item} onDone={endIcon} />}
    </Dialog>
  );
}

/** The icons in a row of the picker, and the most rows a shelf shows, so browsing one is a glance. */
const perRow = 11;
const shelfRows = 3;

/** The first of `icons` that fill whole rows; all of them if they don't fill one. The closest come first. */
function wholeRows(icons: readonly ContainerIconName[]): readonly ContainerIconName[] {
  const rows = Math.min(Math.floor(icons.length / perRow), shelfRows);
  return rows === 0 ? icons : icons.slice(0, rows * perRow);
}

type Section = {
  /** Unique in the picker: an icon can be both suggested and on a shelf. */
  id: string;
  title: string;
  icons: readonly ContainerIconName[];
};

function IconPicker({ item, onDone }: { item: Container; onDone: () => void }) {
  const { tree } = useCollectionData();
  const setIcon = useSetIcon();
  const [query, setQuery] = useState("");
  const guided = useMemo(
    () => guideFor([...ancestorsOf(tree, item.id), item].map(({ name }) => name)),
    [tree, item],
  );
  const [shelf, setShelf] = useState<Shelf | "all">(guided?.shelf ?? "all");
  const used = useMemo(() => usedNear(tree, item), [tree, item]);
  const found = useMemo(() => findIcons(query, guided?.shelf), [query, guided]);

  const typed = query.trim();
  const entry = found ? found.entry : guided;
  const suggested = found?.best ?? (guided ? suggestionsOf(guided) : []);
  // Icons its neighbors have go last, so folders side by side tend to differ.
  const tiles = [
    ...suggested.filter((icon) => !used.has(icon)),
    ...suggested.filter((icon) => used.has(icon)),
  ];
  const rest: Section[] = found
    ? [{ id: "related", title: "Related", icons: wholeRows(found.related) }]
    : shelf === "all"
      ? iconKinds.map(({ title, icons }) => ({ id: title, title, icons }))
      : [
          {
            id: "shelf",
            title: shelves.find(({ id }) => id === shelf)?.name ?? "",
            icons: wholeRows(iconsOn(shelf).filter((icon) => !tiles.includes(icon))),
          },
        ];

  const field = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const keys = [
    ...tiles.map((icon) => `best:${icon}`),
    ...rest.flatMap(({ id, icons }) => icons.map((icon) => `${id}:${icon}`)),
  ];
  // The one icon Tab stops at, and the one named at the foot: under the pointer, else focused.
  const [focused, setFocused] = useState<string>();
  const [pointed, setPointed] = useState<ContainerIconName>();
  const stop = focused !== undefined && keys.includes(focused) ? focused : keys[0];
  const suitsId = useId();

  const buttons = () => [...(area.current?.querySelectorAll<HTMLElement>("[data-choice]") ?? [])];
  function onKeyDown(event: KeyboardEvent) {
    const all = buttons();
    const at = event.target instanceof HTMLElement ? all.indexOf(event.target) : -1;
    const next = movedTo(
      event.key,
      at,
      all.map((button) => button.getBoundingClientRect()),
    );
    if (next === undefined) return;
    event.preventDefault();
    (next === -1 ? field.current : all[next])?.focus();
  }
  function onFieldKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      buttons()[0]?.focus();
    } else if (event.key === "Enter" && found && tiles[0]) {
      event.preventDefault();
      choose(tiles[0]);
    }
  }
  function choose(icon: ContainerIconName | null) {
    setIcon(item.id, icon);
    onDone();
  }

  const color = effectiveColor(item, tree.byId);
  const choice = (section: string, icon: ContainerIconName) => ({
    type: "button" as const,
    "data-choice": icon,
    "aria-pressed": icon === item.icon,
    "aria-describedby": stop === `${section}:${icon}` ? suitsId : undefined,
    tabIndex: stop === `${section}:${icon}` ? 0 : -1,
    onFocus: () => {
      setFocused(`${section}:${icon}`);
      setPointed(icon);
    },
    onBlur: () => setPointed(undefined),
    onPointerEnter: () => setPointed(icon),
    onPointerLeave: () => setPointed(undefined),
    onClick: () => choose(icon),
  });
  const choiceClass = (icon: ContainerIconName) =>
    cn(
      "rounded-lg text-fg-secondary focus-ring-inset outline-none hover:bg-hover",
      icon === item.icon && "bg-selected hover:bg-selected",
    );
  const drawn = (icon: ContainerIconName) => (
    <ContainerIcon kind={item.kind} color={color} icon={icon} className="size-6" />
  );
  const named = pointed ?? item.icon;

  return (
    <DialogContent className="max-w-[30rem] gap-3" initialFocus={field}>
      <DialogHeader>
        <DialogTitle className="truncate">Icon for {item.name}</DialogTitle>
      </DialogHeader>
      <div className="relative">
        <Search
          strokeWidth={1.5}
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-fg-tertiary"
        />
        <Input
          ref={field}
          aria-label="Search icons"
          autoComplete="off"
          spellCheck={false}
          placeholder="Try a genre, a mood or a thing"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onFieldKeyDown}
          className="pl-8"
        />
      </div>
      {/* As high for any search and shelf, so the dialog never jumps. */}
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- its buttons take the keys */}
      <div
        ref={area}
        onKeyDown={onKeyDown}
        className="-mx-2 flex h-80 flex-col gap-4 overflow-y-auto px-2"
      >
        {typed && !found && <p className="text-fg-secondary">Nothing for “{typed}”.</p>}
        {tiles.length > 0 && (
          <fieldset className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
            <Heading>{entry ? `Suggested for ${entry.label}` : `Matches for “${typed}”`}</Heading>
            <div className="grid grid-cols-3 gap-1">
              {tiles.map((icon) => (
                <button
                  key={icon}
                  {...choice("best", icon)}
                  className={cn(
                    choiceClass(icon),
                    "flex h-11 min-w-0 items-center gap-2 px-2 text-left",
                  )}
                >
                  {drawn(icon)}
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-fg-primary">{iconName(icon)}</span>
                    {used.has(icon) && (
                      <span className="truncate text-small text-fg-tertiary">
                        Used by {used.get(icon)}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <div className="flex flex-col gap-2">
          {!found && (
            <Select
              aria-label="Browse icons"
              value={shelf}
              onChange={({ target }) =>
                setShelf(shelves.find(({ id }) => id === target.value)?.id ?? "all")
              }
              className="h-7 self-start"
            >
              {shelves.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
              <option value="all">All icons</option>
            </Select>
          )}
          {rest.map(
            ({ id, title, icons }) =>
              icons.length > 0 && (
                <fieldset key={id} className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
                  {id === "shelf" ? (
                    <legend className="sr-only">{title}</legend>
                  ) : (
                    <Heading>{title}</Heading>
                  )}
                  <div className="grid grid-cols-[repeat(auto-fill,2.5rem)] justify-between gap-y-0.5">
                    {icons.map((icon) => (
                      <button
                        key={icon}
                        aria-label={iconName(icon)}
                        {...choice(id, icon)}
                        className={cn(choiceClass(icon), "grid size-10 place-items-center")}
                      >
                        {drawn(icon)}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ),
          )}
        </div>
      </div>
      <div className="flex h-7 items-center justify-between gap-3">
        <p className="min-w-0 truncate text-small text-fg-tertiary">
          {named ? (
            <>
              <span aria-hidden data-slot="icon-name" className="mr-2 text-fg-primary">
                {iconName(named)}
              </span>
              <span id={suitsId}>{suitsOf(named).slice(0, 4).join(", ")}</span>
            </>
          ) : (
            "Point at an icon to see what it suits."
          )}
        </p>
        {item.icon !== null && <Button onClick={() => choose(null)}>No icon</Button>}
      </div>
      <output className="sr-only">
        {typed &&
          (found
            ? `${tiles.length} suggested, ${rest[0]?.icons.length ?? 0} related`
            : "Nothing found")}
      </output>
    </DialogContent>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return (
    <legend className="mb-1.5 p-0 text-small font-medium text-fg-secondary">{children}</legend>
  );
}
