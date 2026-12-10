// The collection views (DS-30, DS-32, DS-40, DS-49, DS-105; FR-01.3, FR-05): each view's header (breadcrumbs, its
// name as the heading and in the page title, and View options) over what it holds, or its empty state with one way
// forward. Folders and the root show their folders and lists as rows, in the view's sort; lists and Unsorted their
// albums as rows or cards, sorted and grouped as the person chose (FR-05.1, FR-05.7). Manual order is the person's
// arrangement (TS-16, TON-36), then DS-44's fallback for the rest: a list's albums in the order they were added,
// Unsorted's newest first (DS-51). A folder link that names a list leads to the list, and the other way round; a
// folder or list that doesn't exist says so, once the collection has loaded.

import { phoneRootTab } from "@/common/device";
import { useNarrowScreen } from "@/common/media";
import { PageHeader, toCollection, useDocumentTitle, type PathStep } from "@/common/page-header";
import { pageScroll } from "@/common/page-scroll";
import { useShell } from "@/common/shell-context";
import { count as counted } from "@/common/words";
import { useCapture } from "@/features/capture/capture-context";
import { CaptureRows } from "@/features/capture/capture-rows";
import { LearnMore } from "@/features/help/links";
import { CopyShareButton } from "@/features/sharing/copy-share";
import { OwnerPill } from "@/features/sharing/owner-pill";
import { PhoneShared } from "@/features/sharing/phone-shared";
import { useSharedEntries } from "@/features/sharing/shared-entries";
import { useConnection } from "@/features/sync/sync-provider";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Inbox, Pencil, Plus, Share2, TextAlignStart, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import {
  entryOrder,
  unsortedOrder,
  type Album,
  type Container,
  type ContainerKind,
  type Membership,
  servicesSentence,
} from "@tonaris/domain";
import { Button, buttonVariants } from "@tonaris/ui/components/button";
import { SegmentedControl } from "@tonaris/ui/components/segmented-control";
import {
  Tooltip,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
} from "@tonaris/ui/components/tooltip";

import { AlbumCards } from "./album-cards";
import { AlbumDetails } from "./album-details";
import { AlbumRows } from "./album-rows";
import { useAlbumArrangement, useContainerArrangement } from "./arrangement";
import { useCollectionDialogs } from "./collection-dialogs";
import { useMode } from "./collection-mode";
import { useCollectionUi, useStartEditor, useViewContainerId } from "./collection-ui";
import { ContainerCards } from "./container-cards";
import { ContainerDescription } from "./container-description";
import { ContainerRows } from "./container-rows";
import { useCollectionData } from "./data";
import { useDeleteContainer } from "./delete-containers";
import { useDescriptionPanel } from "./description-panel";
import { useDropHandler } from "./drag";
import { useCollapsedGroups } from "./groups";
import { ModeSwitch } from "./mode-switch";
import { useStartNaming } from "./naming";
import {
  ContainerLink,
  shareHref,
  sharingRefusal,
  useCollectionPlace,
  useIsShareTop,
  useOpenContainer,
} from "./place";
import { usePositioner } from "./position-dialog";
import { SelectionProvider, useSelectionState } from "./selection";
import { SelectionBar } from "./selection-bar";
import { ancestorsOf } from "./tree";
import type { ViewMoves } from "./use-rearrange";
import { ViewOptions } from "./view-options";

function Body({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      {children}
    </div>
  );
}

/**
 * A folder's or the root's folders and lists, as rows (DS-41), in the view's sort, as the tree holds them too. Sorted by
 * creation date, the rows show when each was created.
 */
function ContainersBody({
  containers,
  label,
  viewKey,
  lead,
}: {
  containers: readonly Container[];
  label: string;
  viewKey: string;
  /** What scrolls above them: the folder's description (TON-292). */
  lead?: ReactNode;
}) {
  const { tree, counts } = useCollectionData();
  const {
    presentation,
    shown,
    manual,
    moves: arranged,
  } = useContainerArrangement(containers, viewKey);
  const { editing } = useMode();
  const moves = useMemo<ViewMoves>(
    () => ({ manual, handles: manual && editing, ...arranged }),
    [manual, editing, arranged],
  );
  useDropHandler(viewKey, moves.drop);
  usePositioner(moves);
  const childCounts = (folderId: string) => tree.children.get(folderId)?.length ?? 0;
  // Cards by default, rows as chosen (TON-174).
  if (presentation.layout === "grid") {
    return (
      <ContainerCards
        containers={shown}
        label={label}
        viewKey={viewKey}
        contentsOf={(container) =>
          container.kind === "list"
            ? counted(counts.get(container.id) ?? 0, "album", "albums")
            : counted(childCounts(container.id), "folder or list", "folders and lists")
        }
        moves={moves}
        lead={lead}
      />
    );
  }
  return (
    <ContainerRows
      containers={shown}
      label={label}
      viewKey={viewKey}
      albumCounts={counts}
      childCounts={childCounts}
      showCreated={presentation.sortMode === "created"}
      moves={moves}
      lead={lead}
    />
  );
}

/** A list's albums in the order they were added, oldest first: the fallback manual order arranges (DS-44). */
function addedOrder(
  entries: readonly Membership[],
  albumsById: ReadonlyMap<string, Album>,
): Album[] {
  return entries.toSorted(entryOrder).flatMap((entry) => albumsById.get(entry.albumId) ?? []);
}

/** Unsorted's albums newest first, an inbox: the fallback manual order arranges (DS-51). */
function newestFirst(albums: readonly Album[]): Album[] {
  return albums.toSorted(unsortedOrder);
}

/**
 * A list's or Unsorted's albums, as rows or cards (DS-21, DS-22, DS-40), sorted and grouped as the view's
 * presentation says (FR-05.1, FR-05.7, FR-05.8), and rearranged under Manual (DS-49). `albums` come in the view's
 * fallback order, which Manual arranges by the person's keys (TS-16).
 */
function AlbumsBody({
  albums,
  label,
  viewKey,
  lead,
}: {
  albums: readonly Album[];
  label: string;
  viewKey: string;
  /** What scrolls above them: the list's description (TON-292). */
  lead?: ReactNode;
}) {
  const { presentation, sections, manual, moves: arranged } = useAlbumArrangement(albums, viewKey);
  const { editing } = useMode();
  const moves = useMemo<ViewMoves>(
    () => ({ manual, handles: manual && editing, ...arranged }),
    [manual, editing, arranged],
  );
  useDropHandler(viewKey, moves.drop);
  usePositioner(moves);
  const [collapsed, toggle] = useCollapsedGroups(viewKey);
  const { layout } = presentation;
  const props = { sections, label, viewKey, collapsed, onToggle: toggle, moves, lead };
  // Selecting is Editing mode's, on a computer (TON-231).
  const narrow = useNarrowScreen();
  const order = useMemo(
    () => sections.flatMap((section) => section.albums.map((album) => album.id)),
    [sections],
  );
  const selection = useSelectionState(order, editing && !narrow, viewKey);
  const { setSelection } = useCollectionUi();
  useEffect(() => setSelection(selection), [setSelection, selection]);
  const { tree } = useCollectionData();
  const viewId = useViewContainerId();
  const shown = viewId === undefined ? undefined : tree.byId.get(viewId);
  const list = shown?.kind === "list" ? shown : undefined;
  return (
    <SelectionProvider value={selection}>
      {layout === "grid" ? <AlbumCards {...props} /> : <AlbumRows {...props} />}
      <SelectionBar selection={selection} list={list} />
    </SelectionProvider>
  );
}

/**
 * A collection view's header: its path and name, the mode toggle with Editing's tint (DS-45), and View options
 * (DS-49).
 */
function ViewHeader({
  title,
  breadcrumbs,
  path,
  viewKey,
  kind,
  container,
  viewOptions = true,
}: {
  title: string;
  breadcrumbs?: ReactNode[];
  /** On a phone, the views above, for Back and the name's path (DS-110, TON-153). */
  path?: readonly PathStep[];
  viewKey: string;
  kind: "albums" | "containers";
  /** Whether it offers View options; a phone's Shared has none (TON-134). */
  viewOptions?: boolean;
  /** The folder or list on view, which Editing mode can delete (DS-50). */
  container?: { id: string; kind: "folder" | "list" };
}) {
  const { editing } = useMode();
  const deleteContainer = useDeleteContainer();
  const { startShare } = useCollectionDialogs();
  const { runCommand } = useShell();
  const narrow = useNarrowScreen();
  const offline = useConnection() === "offline";
  const place = useCollectionPlace();
  const inShare = place.kind === "share";
  const isShareTop = useIsShareTop();
  // In a share, names are asked for in a dialog, as the sidebar shows the person's own collection (TON-191).
  const setNaming = useStartNaming();
  const { open: openDescription } = useDescriptionPanel();
  return (
    <PageHeader
      title={title}
      breadcrumbs={breadcrumbs}
      path={path}
      editing={editing}
      actions={
        <>
          {/* In a share the person edits, who it is from, as a viewer's page says (DS-70). */}
          {inShare && <OwnerPill rootId={place.rootId} prefix="Can edit" />}
          {/* And they may make a copy their own (FR-07.22, TON-133). */}
          {inShare && container && <CopyShareButton shared={{ ...container, name: title }} />}
          {editing && inShare && container?.kind === "folder" && (
            <>
              <Button
                variant="ghost"
                disabled={offline}
                onClick={() =>
                  setNaming({
                    mode: "new",
                    kind: "list",
                    parentId: container.id,
                    parentName: title,
                  })
                }
              >
                <Plus strokeWidth={1.5} aria-hidden />
                New list
              </Button>
              <Button
                variant="ghost"
                disabled={offline}
                onClick={() =>
                  setNaming({
                    mode: "new",
                    kind: "folder",
                    parentId: container.id,
                    parentName: title,
                  })
                }
              >
                <Plus strokeWidth={1.5} aria-hidden />
                New folder
              </Button>
            </>
          )}
          {/* Sharing is the owner's, on the desktop (DS-65); it waits while offline. */}
          {container && sharingRefusal(place, narrow) === undefined && (
            <Button
              variant="ghost"
              aria-keyshortcuts="Shift+S"
              disabled={offline}
              onClick={() => startShare(container.id)}
            >
              <Share2 strokeWidth={1.5} aria-hidden />
              Share
            </Button>
          )}
          {/* Rename opens the name's editor in the sidebar, as F2 does (TON-117), or, in a share, here; it waits
          while offline. */}
          {editing && container && (
            <Button
              variant="ghost"
              disabled={offline}
              onClick={() =>
                inShare
                  ? setNaming({ mode: "rename", container: { ...container, name: title } })
                  : runCommand("rename", { container: container.id })
              }
            >
              <Pencil strokeWidth={1.5} aria-hidden />
              Rename
            </Button>
          )}
          {/* Description opens the description's panel (TON-292); it waits while offline. An icon, named in its
          tooltip: with its word, it left the name no room beside a panel or in a share the person edits. */}
          {editing && container && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button variant="ghost" size="icon" aria-label="Description" disabled={offline} />
                }
                onClick={() => openDescription(container.id)}
              >
                <TextAlignStart strokeWidth={1.5} aria-hidden />
              </TooltipTrigger>
              <TooltipContent side="bottom">Description</TooltipContent>
            </Tooltip>
          )}
          {/* The shared folder or list itself stays where its owner put it (FR-07.20). */}
          {editing && container && !isShareTop(container.id) && (
            <Button
              variant="ghost"
              disabled={offline}
              onClick={() => deleteContainer(container.id)}
            >
              <Trash2 strokeWidth={1.5} aria-hidden />
              {container.kind === "folder" ? "Delete folder" : "Delete list"}
            </Button>
          )}
          <ModeSwitch />
          {viewOptions && <ViewOptions key={viewKey} viewKey={viewKey} kind={kind} />}
        </>
      }
    />
  );
}

/** An empty view: one sentence and at most one action (DS-105). */
function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <Body>
      <p className="max-w-sm text-fg-secondary">{text}</p>
      {action}
    </Body>
  );
}

/**
 * Opens the capture dialog for the list on view (DS-48), with manual entry one step further, and C in its tooltip
 * (TON-122); disabled offline.
 */
function AddAlbumButton({ variant }: { variant: "primary" | "ghost" }) {
  const capture = useCapture();
  if (useConnection() === "offline") {
    return (
      <Tooltip>
        <TooltipTrigger render={<Button variant={variant} aria-disabled />}>
          <Plus strokeWidth={1.5} aria-hidden />
          Add album
        </TooltipTrigger>
        <TooltipContent>You're offline</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button variant={variant} aria-keyshortcuts="C" />}
        onClick={() => capture?.openDialog()}
      >
        <Plus strokeWidth={1.5} aria-hidden />
        Add album
      </TooltipTrigger>
      <TooltipContent>
        Add album<TooltipShortcut>C</TooltipShortcut>
      </TooltipContent>
    </Tooltip>
  );
}

/** Starts a new list in `parentId`, named in the sidebar; disabled offline (DS-81). */
function NewListButton({ parentId }: { parentId: string | null }) {
  const startEditor = useStartEditor();
  if (useConnection() === "offline") {
    return (
      <Tooltip>
        <TooltipTrigger render={<Button aria-disabled />}>New list</TooltipTrigger>
        <TooltipContent>You're offline</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <Button
      variant="primary"
      onClick={() => startEditor({ mode: "create", kind: "list", parentId, name: "" })}
    >
      New list
    </Button>
  );
}

/**
 * A phone's root screen ends with Unsorted, which the sidebar holds on a wider screen (DS-110); Shared with me is
 * the switch's other side (TON-134). Trash stays on the desktop.
 */
function PhoneRootLinks() {
  const { unsortedAlbums } = useCollectionData();
  const row =
    "flex min-h-12 items-center gap-2.5 rounded-md px-2 text-fg-primary outline-none hover:bg-hover focus-ring-flush";
  return (
    <nav aria-label="More" className="shrink-0 border-t border-subtle px-4 py-2">
      <Link to="/unsorted" className={row}>
        <Inbox strokeWidth={1.5} aria-hidden className="size-4 text-fg-secondary" />
        <span className="flex-1">Unsorted</span>
        <span className="text-fg-tertiary tabular-nums">{unsortedAlbums.length}</span>
      </Link>
    </nav>
  );
}

/**
 * A phone's Collection screen switches between the person's own folders and lists and those shared with them
 * (TON-134): `?show=shared`, or else the side last chosen on the device.
 */
function usePhoneTab(): ["mine" | "shared", (tab: "mine" | "shared") => void] {
  const { accountId } = useCollectionUi();
  const show = useSearch({ from: "/_workspace/c", select: (search) => search.show });
  const navigate = useNavigate();
  // Kept in state too: going from a remembered Shared to Mine leaves the URL as it was.
  const [remembered, setRemembered] = useState(() => phoneRootTab.read(accountId));
  const tab = show ?? remembered;
  const choose = (next: "mine" | "shared") => {
    phoneRootTab.write(accountId, next);
    setRemembered(next);
    void navigate({
      to: "/c",
      search: next === "shared" ? { show: "shared" } : {},
      replace: true,
    });
  };
  return [tab, choose];
}

function PhoneSwitch({
  tab,
  onChange,
}: {
  tab: "mine" | "shared";
  onChange: (tab: "mine" | "shared") => void;
}) {
  const shared = useSharedEntries().entries?.length ?? 0;
  return (
    <div className="shrink-0 px-4 pt-3">
      <SegmentedControl
        aria-label="Show"
        size="touch"
        value={tab}
        onValueChange={onChange}
        options={[
          { value: "mine", label: "Mine" },
          { value: "shared", label: shared > 0 ? `Shared · ${shared}` : "Shared" },
        ]}
      />
    </div>
  );
}

export function RootView() {
  const { tree, ready } = useCollectionData();
  const narrow = useNarrowScreen();
  const [tab, setTab] = usePhoneTab();
  useDocumentTitle("Collection");
  const count = tree.roots.length;
  const shared = narrow && tab === "shared";
  return (
    <>
      <ViewHeader title="Collection" viewKey="root" kind="containers" viewOptions={!shared} />
      {narrow && ready && <PhoneSwitch tab={tab} onChange={setTab} />}
      {shared ? (
        <PhoneShared />
      ) : !ready ? null : count > 0 ? (
        <ContainersBody containers={tree.roots} label="Collection" viewKey="root" />
      ) : (
        <Empty
          text="Start your collection — paste an album link or create a list."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <NewListButton parentId={null} />
              {/* The first run's second way in (DS-105): an AI client adds albums through MCP. */}
              <Link to="/settings/connections" className={buttonVariants({ variant: "ghost" })}>
                Connect an AI assistant
              </Link>
              <LearnMore page="start-here/your-first-ten-minutes" about="getting started" />
            </div>
          }
        />
      )}
      {narrow && ready && !shared && <PhoneRootLinks />}
    </>
  );
}

const kindNames: Record<ContainerKind, string> = { folder: "Folder", list: "List" };

export function ContainerView({ id, kind }: { id: string; kind: ContainerKind }) {
  const { tree, current, albumsById, entriesByList } = useCollectionData();
  const { editing } = useMode();
  const open = useOpenContainer();
  const place = useCollectionPlace();
  const container = tree.byId.get(id);
  const entries = entriesByList.get(id);
  const albums = useMemo(() => addedOrder(entries ?? [], albumsById), [entries, albumsById]);
  useDocumentTitle(container?.name ?? (current ? "Not available" : kindNames[kind]));

  // A folder's path given a list, or a list's given a folder, leads to the right one (DS-32).
  useEffect(() => {
    if (!container || container.kind === kind) return;
    void open(container, { replace: true });
  }, [container, kind, open]);

  if (!container) {
    if (!current) return <PageHeader title={kindNames[kind]} />;
    return (
      <>
        <PageHeader title="Not available" />
        <Body>
          <p className="text-fg-secondary">This folder or list isn't available.</p>
          {place.kind === "share" ? (
            <Link to="/shared" className="text-accent-solid underline-offset-4 hover:underline">
              Go to Shared with me
            </Link>
          ) : (
            <Link to="/c" className="text-accent-solid underline-offset-4 hover:underline">
              Go to your collection
            </Link>
          )}
        </Body>
      </>
    );
  }

  const ancestors = ancestorsOf(tree, id);
  // In a share, its path starts at Shared with me (DS-70).
  const path =
    place.kind === "share"
      ? [
          { to: "/shared", label: "Shared with me" },
          ...ancestors.map((folder) => ({
            to: shareHref(place.rootId, folder.id),
            label: folder.name,
          })),
        ]
      : [
          toCollection,
          ...ancestors.map((folder) => ({ to: `/f/${folder.id}`, label: folder.name })),
        ];
  const breadcrumbs = [
    place.kind === "share" ? (
      <Link key="root" to="/shared" className="hover:text-fg-primary">
        Shared with me
      </Link>
    ) : (
      <Link key="root" to="/c" className="hover:text-fg-primary">
        Collection
      </Link>
    ),
    ...ancestors.map((folder) => (
      <ContainerLink key={folder.id} container={folder} className="hover:text-fg-primary">
        {folder.name}
      </ContainerLink>
    )),
  ];

  // The description scrolls with what the view holds, or, with nothing to hold, tops the empty view (TON-292).
  const description = <ContainerDescription key={id} container={container} />;
  const inside = tree.children.get(id) ?? [];
  const isEmpty = container.kind === "folder" ? inside.length === 0 : albums.length === 0;
  let body: ReactNode;
  if (container.kind === "folder") {
    body =
      inside.length > 0 ? (
        <ContainersBody
          containers={inside}
          label={container.name}
          viewKey={id}
          lead={description}
        />
      ) : (
        <Empty
          text="This folder is empty."
          // In a share, Editing mode's header offers New list (TON-191).
          action={place.kind === "share" ? undefined : <NewListButton parentId={id} />}
        />
      );
  } else {
    // Adding: below the rows in Editing mode, and as the empty list's action (DS-47, DS-48). Captures under way
    // wait at the top (DS-48).
    body = (
      <>
        <CaptureRows listId={id} />
        {albums.length > 0 ? (
          <>
            <AlbumsBody albums={albums} label={container.name} viewKey={id} lead={description} />
            {editing && (
              <div className="shrink-0 border-t border-subtle px-4 py-2">
                <AddAlbumButton variant="ghost" />
              </div>
            )}
          </>
        ) : (
          <Empty
            text={`No albums yet. Paste a ${servicesSentence("or")} link.`}
            action={<AddAlbumButton variant="primary" />}
          />
        )}
      </>
    );
  }

  return (
    <>
      <ViewHeader
        title={container.name}
        breadcrumbs={breadcrumbs}
        path={path}
        viewKey={id}
        kind={container.kind === "folder" ? "containers" : "albums"}
        container={container}
      />
      {isEmpty && description}
      {body}
    </>
  );
}

export function UnsortedView() {
  const { unsortedAlbums, ready } = useCollectionData();
  const albums = useMemo(() => newestFirst(unsortedAlbums), [unsortedAlbums]);
  useDocumentTitle("Unsorted");
  return (
    <>
      <ViewHeader title="Unsorted" path={[toCollection]} viewKey="unsorted" kind="albums" />
      <CaptureRows listId={null} />
      {!ready ? null : albums.length > 0 ? (
        <AlbumsBody albums={albums} label="Unsorted" viewKey="unsorted" />
      ) : (
        <Empty text="Albums that aren't in any list show up here." />
      )}
    </>
  );
}

/** An album on its own page (DS-32): `/a/{albumId}`, its details as the inspector shows them. */
export function AlbumView({ id }: { id: string }) {
  const { current, albumsById } = useCollectionData();
  const { editing } = useMode();
  const album = albumsById.get(id);
  useDocumentTitle(album?.title ?? (current ? "Not available" : "Album"));
  if (!album) {
    if (!current) return <PageHeader title="Album" />;
    return (
      <>
        <PageHeader title="Not available" />
        <Body>
          <p className="text-fg-secondary">This album isn't available.</p>
          <Link to="/c" className="text-accent-solid underline-offset-4 hover:underline">
            Go to your collection
          </Link>
        </Body>
      </>
    );
  }
  return (
    <>
      <PageHeader
        title={album.title}
        path={[toCollection]}
        editing={editing}
        actions={<ModeSwitch />}
      />
      <div {...pageScroll("view")} className="min-h-0 flex-1 overflow-y-auto">
        <div className="max-w-xl">
          <AlbumDetails album={album} />
        </div>
      </div>
    </>
  );
}
