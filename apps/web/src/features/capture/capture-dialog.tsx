// The capture dialog (DS-48; FR-02.1, FR-02.2, FR-02.4, FR-02.13): `C` or "+ Add album" opens "Add albums", which
// takes one link per line and a destination: the list on view, another list found by typing (TON-181), or none, so
// the albums go to Unsorted. Add, or ⌘Enter, captures each line; a line that isn't a link gets its reason in its row,
// as a paste's would. "Enter manually" opens the manual entry form for the same destination instead (DS-47).
// Text that starts as a JSON object is an album list (TS-137): checked whole, it becomes a checklist of its albums,
// all ticked, and Add imports the ticked ones; a list that doesn't fit keeps the text with its reason.

import { ariaShortcut } from "@/common/shortcuts";
import { emptyForm } from "@/features/collection/album-form";
import { useCollectionDialogs } from "@/features/collection/collection-dialogs";
import { ListField } from "@/features/collection/list-field";
import { useCollectionPlace } from "@/features/collection/place";
import { LearnMore } from "@/features/help/links";
import { CapacityNotice } from "@/features/settings/usage";
import { useMemo, useRef, useState, type FormEvent } from "react";

import { maxBatchItems, servicesSentence } from "@tonaris/domain";
import { Button } from "@tonaris/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@tonaris/ui/components/dialog";
import { Field } from "@tonaris/ui/components/field";
import { Textarea } from "@tonaris/ui/components/textarea";

import { isAlbumListText, readAlbumList, type AlbumListRead } from "./album-list";
import { useCapture } from "./capture-context";
import { ImportChecklist, listSummary } from "./import-checklist";
import { linesIn } from "./links-in";

export function CaptureDialog() {
  const ui = useCapture();
  // Each opening starts empty.
  const [opened, setOpened] = useState(0);
  const [shown, setShown] = useState(ui?.dialog);
  if (ui?.dialog !== shown) {
    setShown(ui?.dialog);
    if (ui?.dialog) setOpened((count) => count + 1);
  }
  return ui?.dialog ? (
    <CaptureForm key={opened} listId={ui.dialog.listId} text={ui.dialog.text} />
  ) : null;
}

/** All the albums of a list, by their place in it: all ticked to start with. */
const everyAlbum = (list: AlbumListRead | undefined): ReadonlySet<number> =>
  new Set(list?.status === "read" ? list.albums.map((album) => album.position) : []);

function CaptureForm({
  listId: initialList,
  text: initialText,
}: {
  listId: string | null;
  text: string;
}) {
  const ui = useCapture();
  const { startNewAlbum } = useCollectionDialogs();
  const [text, setText] = useState(initialText);
  const [listId, setListId] = useState(initialList);
  const [problem, setProblem] = useState<string>();
  const linksRef = useRef<HTMLTextAreaElement>(null);
  const inShare = useCollectionPlace().kind === "share";
  const list = useMemo(() => (isAlbumListText(text) ? readAlbumList(text) : undefined), [text]);
  const [selected, setSelected] = useState(() => everyAlbum(list));
  const [selectedFor, setSelectedFor] = useState(list);
  // A new list starts with every album ticked.
  if (list !== selectedFor) {
    setSelectedFor(list);
    setSelected(everyAlbum(list));
  }
  const read = list?.status === "read" ? list : undefined;
  const shownProblem = problem ?? (list?.status === "refused" ? list.reason : undefined);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    // In a share, they go in one of its lists (TON-191).
    if (inShare && listId === null) {
      setProblem("Choose a list in this share.");
      return;
    }
    if (list) {
      if (!read) {
        linksRef.current?.focus();
        return;
      }
      const chosen = read.albums.filter((album) => selected.has(album.position));
      if (chosen.length === 0) {
        setProblem("Choose at least one album.");
        return;
      }
      if (ui?.importAlbums(chosen, listId)) ui.closeDialog();
      return;
    }
    const lines = linesIn(text);
    if (lines.length === 0) {
      setProblem(`Paste at least one ${servicesSentence("or")} link.`);
      linksRef.current?.focus();
      return;
    }
    // At most one batch at once (TS-25).
    if (lines.length > maxBatchItems) {
      setProblem(`Add up to ${maxBatchItems} links at once.`);
      linksRef.current?.focus();
      return;
    }
    if (ui?.capture(lines, listId)) ui.closeDialog();
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) ui?.closeDialog();
      }}
    >
      <DialogContent className="max-w-[560px]" initialFocus={linksRef}>
        <DialogHeader>
          <DialogTitle>Add albums</DialogTitle>
          <DialogDescription>
            Paste {servicesSentence("or")} album or track links, or an album list.{" "}
            <LearnMore page="add-albums/import-an-album-list" about="album lists" />
          </DialogDescription>
        </DialogHeader>
        <CapacityNotice />
        {/* ⌘Enter adds from any field (DS-47, DS-78). */}
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={submit}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) submit(event);
          }}
        >
          {read ? (
            <Field group label={listSummary(read)} problem={problem}>
              {(control, labelId) => (
                <fieldset
                  aria-labelledby={labelId}
                  aria-describedby={control["aria-describedby"]}
                  className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0"
                >
                  <ImportChecklist
                    list={read}
                    listId={listId}
                    selected={selected}
                    onChange={(next) => {
                      setSelected(next);
                      setProblem(undefined);
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="self-start"
                    onClick={() => {
                      setText("");
                      setProblem(undefined);
                      // The field comes back on the next render.
                      requestAnimationFrame(() => linksRef.current?.focus());
                    }}
                  >
                    Paste something else
                  </Button>
                </fieldset>
              )}
            </Field>
          ) : (
            <Field label="Links" problem={shownProblem}>
              {(control) => (
                <Textarea
                  {...control}
                  ref={linksRef}
                  rows={5}
                  spellCheck={false}
                  autoComplete="off"
                  placeholder="One link per line"
                  value={text}
                  onChange={(event) => {
                    setText(event.target.value);
                    setProblem(undefined);
                  }}
                  className="min-h-24"
                />
              )}
            </Field>
          )}

          <ListField listId={listId} onChange={setListId} />

          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                ui?.closeDialog();
                startNewAlbum({ form: emptyForm(listId) });
              }}
            >
              Enter manually
            </Button>
            <div className="flex gap-2">
              <Button type="button" onClick={() => ui?.closeDialog()}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                aria-keyshortcuts={ariaShortcut("Meta+Enter")}
              >
                {read
                  ? `Add ${selected.size === 1 ? "1 album" : `${selected.size} albums`}`
                  : "Add"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
