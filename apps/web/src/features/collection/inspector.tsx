// The album inspector (DS-46, DS-30), in a frame (`SidePanel`) the description panel shares (TON-292): the album
// named by `?album=` beside the view, or over it on a narrow window, as
// wide as its left edge was dragged, 380 px at first (TON-124). On a phone it is a sheet over the view, read-only as phones are, with an Open button for each
// service (DS-110); it takes the focus when it opens. Esc closes it, unless a field, dialog, popover or menu has the
// keys; so does Close. An album that is gone says so (DS-82's "removed elsewhere" pattern).
// The shell slides it in and out (inspector-slide.ts, TON-159); while it slides out it is inert, and beside the view it
// floats at the window's edge, so the view has its width back at once. In Editing mode its header has "Delete from
// collection…", beside Close, always in view (TON-162).

import { inspectorWidths } from "@/common/device";
import { pageScroll } from "@/common/page-scroll";
import { ResizeHandle } from "@/common/resize-handle";
import { ariaShortcut, inLayer, isTextField, keysLabel } from "@/common/shortcuts";
import { useConnection } from "@/features/sync/sync-provider";
import { Trash2, X } from "lucide-react";
import { useEffect, useRef, type ReactNode, type Ref } from "react";

import { Button } from "@tonaris/ui/components/button";
import {
  Tooltip,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
} from "@tonaris/ui/components/tooltip";
import { cn } from "@tonaris/ui/lib/utils";

import { AlbumDetails } from "./album-details";
import { useCollectionDialogs } from "./collection-dialogs";
import { useMode } from "./collection-mode";
import { useCollectionData } from "./data";
import { useInspector } from "./inspector-state";

/** Beside the view, over it on a narrow window, or a phone's sheet. */
export type InspectorPlacement = "beside" | "overlay" | "sheet";

export function AlbumInspector({
  ref,
  albumId,
  closing,
  placement,
  width,
  onResize,
}: {
  ref: Ref<HTMLElement>;
  /** The album shown: `?album=`'s, or, while the panel slides out, the one it showed. */
  albumId: string;
  closing: boolean;
  placement: InspectorPlacement;
  width: number;
  onResize: (width: number) => void;
}) {
  const { close } = useInspector();
  const { albumsById, current } = useCollectionData();
  const album = albumsById.get(albumId);
  const closeButton = useRef<HTMLButtonElement>(null);
  const sheet = placement === "sheet";

  useEffect(() => {
    if (sheet) closeButton.current?.focus();
  }, [sheet]);

  useEffect(() => {
    if (closing) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (isTextField(event.target) || inLayer(event.target)) return;
      close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [close, closing]);

  return (
    <SidePanel
      ref={ref}
      label="Album"
      closing={closing}
      placement={placement}
      width={width}
      onResize={onResize}
      actions={
        <>
          {album && <DeleteAlbum albumId={album.id} />}
          <Button
            ref={closeButton}
            variant="ghost"
            size="icon"
            aria-label="Close album"
            className={cn(sheet && "size-11")}
            onClick={close}
          >
            <X aria-hidden strokeWidth={1.5} />
          </Button>
        </>
      }
    >
      {/* Each album starts at its top, not at the last one's offset (TON-157). */}
      <div key={albumId} {...pageScroll("album")} className="min-h-0 flex-1 overflow-y-auto">
        {album ? (
          <AlbumDetails key={album.id} album={album} />
        ) : (
          current && <p className="p-4 text-fg-secondary">This album isn't available.</p>
        )}
      </div>
    </SidePanel>
  );
}

/**
 * The panel's frame, the album's and a description's (TON-292): beside the view, over it on a narrow window, or a
 * phone's sheet; its name and buttons in a 48 px header, and, off a phone, its left edge dragged to resize it.
 */
export function SidePanel({
  ref,
  label,
  detail,
  actions,
  closing,
  placement,
  width,
  onResize,
  children,
}: {
  ref: Ref<HTMLElement>;
  /** Its name, in its header and for assistive technology. */
  label: string;
  /** Words after the name, in its header: what it is about. */
  detail?: string | undefined;
  /** Its header's buttons, Close last. */
  actions: ReactNode;
  closing: boolean;
  placement: InspectorPlacement;
  width: number;
  onResize: (width: number) => void;
  children: ReactNode;
}) {
  const sheet = placement === "sheet";
  // Over the view, or, beside it, while sliding out.
  const floating = placement === "overlay" || (placement === "beside" && closing);
  return (
    <aside
      ref={ref}
      aria-label={label}
      inert={closing}
      style={floating ? { width } : undefined}
      className={cn(
        "flex min-h-0 min-w-0 flex-col bg-panel",
        placement !== "sheet" && "border-l border-subtle",
        placement === "beside" && !closing && "relative",
        floating && "fixed inset-y-0 right-0 z-50 max-w-full",
        placement === "overlay" && "shadow-floating",
        sheet &&
          "fixed inset-x-0 bottom-0 z-50 h-[92dvh] rounded-t-xl border-t border-subtle pb-[env(safe-area-inset-bottom)] shadow-floating",
      )}
    >
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-subtle pr-2 pl-4">
        <span className="shrink-0 text-small font-medium text-fg-secondary">{label}</span>
        {detail && <span className="min-w-0 truncate text-small text-fg-tertiary">{detail}</span>}
        <div className="ml-auto flex shrink-0 items-center gap-1">{actions}</div>
      </div>
      {!sheet && (
        <ResizeHandle
          label={`Resize ${label.toLowerCase()} panel`}
          edge="left"
          width={width}
          widths={inspectorWidths}
          onResize={onResize}
        />
      )}
      {children}
    </aside>
  );
}

/**
 * "Delete from collection…" (DS-46, TON-162): a trash icon in the header, in Editing mode, so it is in view however
 * long the album's details are. It opens the confirmation, as ⌘⌫ does (DS-50); offline it waits, as edits do (DS-81).
 */
function DeleteAlbum({ albumId }: { albumId: string }) {
  const { editing } = useMode();
  const offline = useConnection() === "offline";
  const { startDeleteAlbum } = useCollectionDialogs();
  if (!editing || offline) return null;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Delete from collection…"
            aria-keyshortcuts={ariaShortcut("Meta+Backspace")}
            className="hover:text-status-danger"
          />
        }
        onClick={() => startDeleteAlbum(albumId)}
      >
        <Trash2 aria-hidden strokeWidth={1.5} />
      </TooltipTrigger>
      <TooltipContent side="bottom">
        Delete from collection…<TooltipShortcut>{keysLabel(["⌘", "⌫"])}</TooltipShortcut>
      </TooltipContent>
    </Tooltip>
  );
}
