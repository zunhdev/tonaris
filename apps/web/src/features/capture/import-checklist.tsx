// The album list's checklist in Add albums (FR-02.13, DS-48): what the list holds, "13 albums by Slipknot, from
// Tidal", then every album with its year and group, all ticked, those already in the destination list marked. All
// albums ticks or unticks them together. Covers aren't shown: artwork comes only through the image proxy, for URLs
// the server signed (TS-103), so an album's cover shows once it is saved.

import { useCollectionData } from "@/features/collection/data";
import { Check, Minus } from "lucide-react";
import { useEffect, useMemo, useRef, type ReactNode } from "react";

import { groupNames, groupOf, serviceNames } from "@tonaris/domain";
import { cn } from "@tonaris/ui/lib/utils";

import type { AlbumListRead, ImportAlbum } from "./album-list";

type ReadList = Extract<AlbumListRead, { status: "read" }>;

const albumsCount = (n: number) => (n === 1 ? "1 album" : `${n} albums`);

/** What the list holds: "13 albums by Slipknot, from Tidal", without what its albums don't share. */
export function listSummary({ albums, artist, service }: ReadList): string {
  return [
    albumsCount(albums.length),
    artist === null ? "" : ` by ${artist}`,
    service === null ? "" : `, from ${serviceNames[service]}`,
  ].join("");
}

/** The links of the albums already in `listId`, as albums keep them (TS-40). */
function useLinksInList(listId: string | null): ReadonlySet<string> {
  const { entriesByList, linksByAlbum } = useCollectionData();
  return useMemo(() => {
    if (listId === null) return new Set<string>();
    const entries = entriesByList.get(listId) ?? [];
    return new Set(
      entries.flatMap((entry) => (linksByAlbum.get(entry.albumId) ?? []).map((link) => link.url)),
    );
  }, [listId, entriesByList, linksByAlbum]);
}

function Box({
  checked,
  mixed = false,
  children,
  onChange,
}: {
  checked: boolean;
  mixed?: boolean;
  children: ReactNode;
  onChange: (checked: boolean) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = mixed;
  }, [mixed]);
  return (
    <label className="flex min-w-0 cursor-pointer items-center gap-3 px-3 py-1.5 hover:bg-hover">
      <span className="relative inline-flex shrink-0 items-center justify-center">
        <input
          ref={ref}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="peer size-4 cursor-pointer appearance-none rounded-sm border border-strong focus-ring outline-none checked:border-accent-solid checked:bg-accent-solid indeterminate:border-accent-solid indeterminate:bg-accent-solid"
        />
        <Check
          aria-hidden
          strokeWidth={3}
          className={cn(
            "pointer-events-none absolute size-3 text-fg-on-accent",
            checked && !mixed ? "block" : "hidden",
          )}
        />
        <Minus
          aria-hidden
          strokeWidth={3}
          className={cn(
            "pointer-events-none absolute size-3 text-fg-on-accent",
            mixed ? "block" : "hidden",
          )}
        />
      </span>
      {children}
    </label>
  );
}

function AlbumLine({
  album,
  inList,
  showArtist,
}: {
  album: ImportAlbum;
  inList: boolean;
  /** For a list of several artists' albums. */
  showArtist: boolean;
}) {
  const { details } = album;
  const facts = [
    ...(showArtist ? [details.artistCredit] : []),
    String(details.originalYear),
    groupNames[groupOf(details)],
  ];
  return (
    <span className="flex min-w-0 flex-1 items-baseline gap-2">
      <span className="truncate text-fg-primary" title={details.title}>
        {details.title}
      </span>
      <span className="truncate text-small text-fg-secondary">{facts.join(" · ")}</span>
      {inList && (
        <span className="ml-auto shrink-0 text-small text-fg-secondary">In this list</span>
      )}
    </span>
  );
}

export function ImportChecklist({
  list,
  listId,
  selected,
  onChange,
}: {
  list: ReadList;
  /** The destination, whose albums are marked. */
  listId: string | null;
  /** The ticked albums, by their place in the list. */
  selected: ReadonlySet<number>;
  onChange: (selected: ReadonlySet<number>) => void;
}) {
  const inList = useLinksInList(listId);
  const { albums } = list;
  const all = selected.size === albums.length;
  const showArtist = list.artist === null;
  return (
    <div className="flex flex-col gap-1" data-slot="import-checklist">
      <Box
        checked={all}
        mixed={!all && selected.size > 0}
        onChange={(checked) =>
          onChange(new Set(checked ? albums.map((album) => album.position) : []))
        }
      >
        <span className="font-medium text-fg-primary">All albums</span>
        <span className="ml-auto text-small text-fg-secondary">
          {selected.size} of {albums.length} chosen
        </span>
      </Box>
      <ul
        aria-label="Albums to add"
        className="flex max-h-72 flex-col overflow-y-auto rounded-md border border-subtle py-1"
      >
        {albums.map((album) => (
          <li key={album.position}>
            <Box
              checked={selected.has(album.position)}
              onChange={(checked) => {
                const next = new Set(selected);
                if (checked) next.add(album.position);
                else next.delete(album.position);
                onChange(next);
              }}
            >
              <AlbumLine album={album} inList={inList.has(album.link)} showArtist={showArtist} />
            </Box>
          </li>
        ))}
      </ul>
    </div>
  );
}
