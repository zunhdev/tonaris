// Link capture in a real browser (AC-06; FR-02.1–FR-02.5, FR-02.9–FR-02.11, FR-06.4; DS-47, DS-48, DS-84), against
// the browser-test API, which answers captures from fixtures (apps/api/src/capture-fixtures.ts). Pasting and the
// capture dialog; albums of each service and a track's album; Unsorted with Add to list; manual entry with the link
// kept, prefilled or after a failure; a failure kept across a reload; the decision card; a batch's panel and report;
// already in the list; a kept link replaced from the inspector; with an album open in the inspector, a paste going to
// its links instead (TON-160); a very long list name staying inside the dialogs (TON-180); and the List field finding
// lists by typing (TON-181); a paste while offline saying so (TON-318); and an album list, refused or offered as a
// checklist and saved without asking any source (TON-336). Each test signs in with its own account.

import { maxNameLength, type Container } from "@tonaris/domain";

import { accounts } from "./support/accounts";
import { signIn } from "./support/sign-in";
import { expect, test, type Locator, type Page } from "./support/test";
import {
  activity,
  created,
  insert,
  list as listNamed,
  live,
  saved,
  toasts,
  violations,
} from "./support/workspace";

test.use({ storageState: { cookies: [], origins: [] } });

/** The fixture links, as `apps/api/src/capture-fixtures.ts` answers them. */
const links = {
  bleachSpotify: "https://open.spotify.com/album/1KQ1Pf4ikoK1jBbOtOHvOv",
  bleachOtherSpotify: "https://open.spotify.com/album/0000000000000000000001",
  bleachTrackSpotify: "https://open.spotify.com/track/3oo3sYwFzKqVvnpQyiAkNx?si=abc",
  nevermindApple: "https://music.apple.com/us/album/nevermind/1440783617",
  inUteroQobuz: "https://open.qobuz.com/album/0060253780880",
  holyDiverTidal: "https://tidal.com/browse/album/77654321",
  // A track in the album, as YouTube Music's player gives it: the album's playlist is the link kept.
  brightFutureYouTube:
    "https://music.youtube.com/watch?v=00000000001&list=OLAK5uy_000000000000000000000000000000001&si=x",
  tidalTrack: "https://tidal.com/track/12345678",
  idealApple: "https://music.apple.com/us/album/1000000001",
  ambiguousApple: "https://music.apple.com/us/album/1000000002",
  slowSpotify: "https://open.spotify.com/album/0000000000000000000007",
  downSpotify: "https://open.spotify.com/album/0000000000000000000009",
};

test("each Add album button shows its key, C, in a tooltip", async ({ page }) => {
  await signIn(page, accounts.addAlbumKey);
  await live(page);
  const tooltip = page.locator('[data-slot="tooltip-content"]');

  const inSidebar = page
    .getByRole("navigation", { name: "Sidebar" })
    .getByRole("button", { name: "Add album" });
  await expect(inSidebar).toHaveAttribute("aria-keyshortcuts", "C");
  await inSidebar.hover();
  await expect(tooltip).toHaveText("Add albumC");
  await expect(tooltip.locator("kbd")).toHaveText("C");
  await page.mouse.move(0, 0);
  await expect(tooltip).toHaveCount(0);

  // An empty list's.
  const doom = listNamed("Doom");
  await insert(page, doom);
  await saved(page);
  await page.goto(`/l/${doom.id}`);
  await live(page);
  const inEmptyList = page.getByRole("main").getByRole("button", { name: "Add album" });
  await expect(inEmptyList).toHaveAttribute("aria-keyshortcuts", "C");
  await inEmptyList.hover();
  await expect(tooltip).toHaveText("Add albumC");
});

/** Pastes `text` with nothing focused, as ⌘V would. */
async function paste(page: Page, text: string): Promise<void> {
  await page.evaluate((pasted) => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", pasted);
    document.body.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }),
    );
  }, text);
}

const grid = (page: Page, name: string) => page.getByRole("grid", { name });
const rowOf = (page: Page, gridName: string, text: string) =>
  grid(page, gridName).getByRole("row").filter({ hasText: text });
/** A dialog's List field, and the "Find a list" field of the popover it opens (TON-181). */
const listField = (dialog: Locator) => dialog.getByRole("combobox", { name: "List", exact: true });
const finder = (page: Page) => page.getByRole("combobox", { name: "Find a list" });
const folder = (name: string, parentId: string | null): Container => ({
  ...listNamed(name),
  kind: "folder",
  parentId,
});
const capturing = (page: Page) => page.getByRole("region", { name: "Albums being added" });
const captureRow = (page: Page, text: string) =>
  capturing(page).getByRole("listitem").filter({ hasText: text });
const form = (page: Page) => page.getByRole("dialog", { name: "New album" });
const inspector = (page: Page) => page.getByRole("complementary", { name: "Album" });
const linksSection = (page: Page) => inspector(page).getByRole("region", { name: "Links" });

/** Opens the list `name`, made for the test, and waits for the stream. */
async function inList(page: Page, name: string) {
  const list = await created(page, name);
  await page.goto(`/l/${list.id}`);
  await live(page);
  return list;
}

test("album links of each service resolve into the list, pasted or added from the dialog, and a track adds its album", async ({
  page,
}) => {
  await signIn(page, accounts.captureList);
  await live(page);
  await inList(page, "Grunge");

  await paste(page, links.bleachSpotify);
  await expect(rowOf(page, "Grunge", "Bleach")).toContainText("1989");
  // Pasting is an edit: Editing mode is on.
  await expect(
    page.getByRole("radiogroup", { name: "Mode" }).getByRole("radio", { name: "Edit" }),
  ).toBeChecked();

  await page.keyboard.press("c");
  const dialog = page.getByRole("dialog", { name: "Add albums" });
  await expect(listField(dialog)).toHaveText("Grunge");
  await dialog
    .getByRole("textbox", { name: "Links" })
    .fill(
      [
        links.nevermindApple,
        links.inUteroQobuz,
        links.holyDiverTidal,
        links.brightFutureYouTube,
      ].join("\n"),
    );
  await page.keyboard.press("Meta+Enter");
  await expect(dialog).toHaveCount(0);
  for (const [title, year] of [
    ["Nevermind", "1991"],
    ["In Utero", "1993"],
    ["Holy Diver", "1983"],
    ["Bright Future", "2024"],
  ]) {
    // oxlint-disable-next-line no-await-in-loop
    await expect(rowOf(page, "Grunge", title ?? "")).toContainText(year ?? "");
  }

  // A track's link adds the album it is on: here Bleach, already in the list.
  await paste(page, links.bleachTrackSpotify);
  await expect(toasts(page).filter({ hasText: "Already in this list" })).toBeVisible();
  await expect(grid(page, "Grunge").getByRole("row").filter({ hasText: "Bleach" })).toHaveCount(1);
  await saved(page);
});

/** The controls in `dialog` that reach past its sides, by label, and whether it scrolls sideways. */
const spills = (dialog: Locator) =>
  dialog.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const controls = [...element.querySelectorAll("textarea, select, input, button")].flatMap(
      (control) => {
        const { left, right } = control.getBoundingClientRect();
        if (left >= box.left && right <= box.right) return [];
        const labelled =
          control instanceof HTMLButtonElement ||
          control instanceof HTMLInputElement ||
          control instanceof HTMLSelectElement ||
          control instanceof HTMLTextAreaElement
            ? control.labels?.[0]?.textContent
            : undefined;
        return [labelled ?? control.getAttribute("aria-label") ?? control.textContent];
      },
    );
    return element.scrollWidth > element.clientWidth ? [...controls, "sideways scroll"] : controls;
  });

test("a very long list name stays inside Add albums and the manual entry form (TON-180)", async ({
  page,
}) => {
  await signIn(page, accounts.captureLongName);
  await live(page);
  // As long as a name may be, on a list other than the one on view: every list is one of the picker's choices.
  const long = await created(
    page,
    "A list with a very long name ".repeat(7).slice(0, maxNameLength).trim(),
  );
  await inList(page, "Grunge");

  await page.keyboard.press("c");
  const dialog = page.getByRole("dialog", { name: "Add albums" });
  await expect(listField(dialog)).toHaveText("Grunge");
  await expect.poll(() => spills(dialog)).toEqual([]);
  await listField(dialog).click();
  await finder(page).fill("very long");
  await page.keyboard.press("Enter");
  await expect(finder(page)).toHaveCount(0);
  await expect(listField(dialog)).toHaveText(long.name);
  await expect.poll(() => spills(dialog)).toEqual([]);

  await dialog.getByRole("button", { name: "Enter manually" }).click();
  await expect(listField(form(page))).toHaveText(long.name);
  await expect.poll(() => spills(form(page))).toEqual([]);
});

test("the List field finds a list by typing, in a popover Esc closes alone, or goes to no list (TON-181)", async ({
  page,
}) => {
  await signIn(page, accounts.captureListField);
  await live(page);
  const rock = folder("Русский рок", null);
  const decade = folder("4 2000-2010-е", rock.id);
  const zemfira = { ...listNamed("Земфира"), parentId: decade.id };
  const mixes = Array.from({ length: 9 }, (_, at) => listNamed(`Mix ${at + 1}`));
  await insert(page, rock, decade, zemfira, ...mixes);
  await saved(page);
  await inList(page, "Grunge");
  const path = "Русский рок › 4 2000-2010-е › Земфира";

  await page.keyboard.press("c");
  const dialog = page.getByRole("dialog", { name: "Add albums" });
  const field = listField(dialog);
  await field.click();
  await expect(finder(page)).toBeFocused();
  // No list first, then 8 lists by path, the chosen one checked; the other 3 are found by typing.
  const options = page.getByRole("listbox", { name: "Lists" }).getByRole("option");
  await expect(options).toHaveCount(9);
  await expect(options.first()).toHaveText("No list (goes to Unsorted)");
  await expect(options.filter({ hasText: "Grunge" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByText("Type to find the other 3 lists.")).toBeVisible();
  expect(await violations(page, '[data-slot="popover-content"]')).toEqual([]);

  // A folder's word and a name's; Enter chooses, closing only the popover.
  await page.keyboard.type("2000 ЗЕМФ");
  await expect(options).toHaveText([path]);
  await page.keyboard.press("Enter");
  await expect(finder(page)).toHaveCount(0);
  await expect(field).toHaveText(path);
  await expect(field).toBeFocused();

  // ↓ opens it too, and Esc closes the popover, not the dialog.
  await page.keyboard.press("ArrowDown");
  await expect(finder(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(finder(page)).toHaveCount(0);
  await expect(field).toBeFocused();
  await expect(dialog).toBeVisible();

  // Manual entry keeps the list, and its Esc too closes only the popover.
  await dialog.getByRole("button", { name: "Enter manually" }).click();
  const manual = listField(form(page));
  await expect(manual).toHaveText(path);
  await manual.click();
  await expect(finder(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(finder(page)).toHaveCount(0);
  await expect(form(page)).toBeVisible();
  await form(page).getByRole("button", { name: "Cancel" }).click();
  await expect(form(page)).toHaveCount(0);

  // No list, the first option, sends the album to Unsorted.
  await page.keyboard.press("c");
  await expect(field).toHaveText("Grunge");
  await field.press("Enter");
  await expect(finder(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(field).toHaveText("No list (goes to Unsorted)");
  await dialog.getByRole("textbox", { name: "Links" }).fill(links.bleachSpotify);
  await page.keyboard.press("Meta+Enter");
  await expect(dialog).toHaveCount(0);
  await expect(toasts(page).filter({ hasText: "Added 'Bleach' to Unsorted" })).toBeVisible();
  await page.goto("/unsorted");
  await live(page);
  await expect(rowOf(page, "Unsorted", "Bleach")).toContainText("Nirvana");
});

test("a link pasted outside a list goes to Unsorted, and Add to list is offered", async ({
  page,
}) => {
  await signIn(page, accounts.captureRoot);
  await live(page);
  await created(page, "Grunge");
  await page.goto("/c");
  await live(page);

  await paste(page, links.bleachSpotify);
  const added = toasts(page).filter({ hasText: "Added 'Bleach' to Unsorted" });
  await expect(added).toBeVisible();
  await added.getByRole("button", { name: "Add to list…" }).click();
  await expect(page.getByRole("dialog", { name: "Add 'Bleach' to a list" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/unsorted");
  await live(page);
  await expect(rowOf(page, "Unsorted", "Bleach")).toContainText("Nirvana");
});

test("a Tidal track link and an unidentified Apple link go to manual entry, keeping the link", async ({
  page,
}) => {
  await signIn(page, accounts.captureManual);
  await live(page);
  await inList(page, "Later");

  await paste(page, links.tidalTrack);
  const track = captureRow(page, "tidal.com/track/12345678");
  await expect(track).toContainText(
    "A Tidal track link doesn't say which album it's on. Enter the album's details; the link is kept.",
  );
  await track.getByRole("button", { name: "Enter manually" }).click();
  await expect(form(page)).toContainText("The link is kept: tidal.com/track/12345678");
  await form(page).getByRole("textbox", { name: "Title" }).fill("Live Evil");
  await form(page).getByRole("textbox", { name: "Artist" }).fill("Black Sabbath");
  await form(page).getByRole("textbox", { name: "Original release year" }).fill("1982");
  await form(page).getByRole("button", { name: "Add album" }).click();
  await expect(rowOf(page, "Later", "Live Evil")).toContainText("1982");
  await expect(capturing(page)).toHaveCount(0);

  await paste(page, links.idealApple);
  await captureRow(page, "music.apple.com").getByRole("button", { name: "Enter manually" }).click();
  // Prefilled with Apple's title, artist and year.
  await expect(form(page).getByRole("textbox", { name: "Title" })).toHaveValue("Idéal");
  await expect(form(page).getByRole("textbox", { name: "Artist" })).toHaveValue("Trust");
  await expect(form(page).getByRole("textbox", { name: "Original release year" })).toHaveValue(
    "1983",
  );
  await form(page).getByRole("button", { name: "Add album" }).click();
  await expect(rowOf(page, "Later", "Idéal")).toContainText("1983");
  await saved(page);

  await rowOf(page, "Later", "Live Evil").getByRole("gridcell").first().click();
  await expect(linksSection(page).getByRole("link", { name: /Open in Tidal/ })).toHaveAttribute(
    "href",
    "https://tidal.com/track/12345678",
  );
});

test("a failure keeps its link across a reload and is entered manually with it; unsupported input is explained", async ({
  page,
}) => {
  await signIn(page, accounts.captureFailure);
  await live(page);
  await inList(page, "Later");

  await paste(page, links.downSpotify);
  const failed = captureRow(page, "0000000000000000000009");
  await expect(failed).toContainText(
    "Couldn't reach MusicBrainz. Try again, or enter the details manually.",
  );
  await expect(failed.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(failed.getByRole("button", { name: "Dismiss" })).toBeVisible();
  await expect(
    toasts(page).filter({ hasText: "Couldn't add an album from this link" }),
  ).toBeVisible();

  await page.reload();
  await live(page);
  await failed.getByRole("button", { name: "Enter manually" }).click();
  await expect(form(page).getByRole("textbox", { name: "Spotify link" })).toHaveValue(
    links.downSpotify,
  );
  await form(page).getByRole("textbox", { name: "Title" }).fill("Heaven and Hell");
  await form(page).getByRole("textbox", { name: "Artist" }).fill("Black Sabbath");
  await form(page).getByRole("textbox", { name: "Original release year" }).fill("1980");
  await form(page).getByRole("button", { name: "Add album" }).click();
  await expect(rowOf(page, "Later", "Heaven and Hell")).toContainText("1980");
  await expect(capturing(page)).toHaveCount(0);
  await saved(page);

  await page.keyboard.press("c");
  const dialog = page.getByRole("dialog", { name: "Add albums" });
  await dialog.getByRole("textbox", { name: "Links" }).fill("Not a link at all");
  await dialog.getByRole("button", { name: "Add" }).click();
  await expect(captureRow(page, "Not a link at all")).toContainText(
    "This doesn't look like a Spotify, Apple Music, Qobuz, Tidal or YouTube Music album or track link.",
  );
  await captureRow(page, "Not a link at all").getByRole("button", { name: "Dismiss" }).click();
  await expect(capturing(page)).toHaveCount(0);
});

test("a link that fits two albums asks which, and saves the one chosen", async ({ page }) => {
  await signIn(page, accounts.captureChoice);
  await live(page);
  await inList(page, "Dio");

  await paste(page, links.ambiguousApple);
  const card = capturing(page).getByRole("region", { name: "Which album is this?" });
  await expect(card.getByRole("button", { name: "Holy Diver" })).toBeVisible();
  await card.getByRole("button", { name: "The Last in Line" }).click();
  await expect(rowOf(page, "Dio", "The Last in Line")).toContainText("1984");
  await expect(capturing(page)).toHaveCount(0);
  await saved(page);
});

test("a batch shows its progress, and its report lists what failed", async ({ page }) => {
  await signIn(page, accounts.captureBatch);
  await live(page);
  await inList(page, "Mixed");

  await paste(
    page,
    [links.slowSpotify, links.bleachSpotify, links.downSpotify, "https://example.com/x"].join("\n"),
  );
  const panel = page.locator('[data-slot="capture-panel"]');
  await expect(panel).toContainText("Adding 4");
  await expect(captureRow(page, "0000000000000000000007")).toContainText("Resolving link…");
  await panel.getByRole("button").click();
  const report = activity(page).locator('[data-slot="batch-report"]');
  await expect(report).toContainText("2 saved · 2 failed", { timeout: 15_000 });
  await expect(panel).toHaveCount(0);
  await expect(rowOf(page, "Mixed", "Master of Reality")).toBeVisible();
  await expect(rowOf(page, "Mixed", "Bleach")).toBeVisible();
  await expect(report.getByRole("button", { name: "Enter manually" })).toHaveCount(2);
});

test("a kept link is reported, and replaced from the inspector", async ({ page }) => {
  await signIn(page, accounts.captureKept);
  await live(page);
  await inList(page, "Grunge");
  await paste(page, links.bleachSpotify);
  await expect(rowOf(page, "Grunge", "Bleach")).toBeVisible();
  await saved(page);

  await paste(page, links.bleachOtherSpotify);
  const kept = toasts(page).filter({ hasText: "Kept your existing Spotify link" });
  await expect(kept).toBeVisible();
  await expect(toasts(page).filter({ hasText: "Already in this list" })).toBeVisible();
  await kept.getByRole("button", { name: "Review" }).click();
  const notice = linksSection(page).locator('[data-slot="kept-link"]');
  await expect(notice).toContainText("Another Spotify link was found for this album");
  await notice.getByRole("button", { name: "Replace" }).click();
  await expect(linksSection(page).getByRole("link", { name: /Open in Spotify/ })).toHaveAttribute(
    "href",
    links.bleachOtherSpotify,
  );
  await expect(notice).toHaveCount(0);
});

test("a link pasted while offline adds nothing, and says why (TON-318)", async ({
  page,
  context,
}) => {
  await signIn(page, accounts.captureOffline);
  await live(page);
  await inList(page, "Grunge");
  await context.setOffline(true);
  await expect(page.getByText("Offline — showing what was last loaded")).toBeVisible();

  await paste(page, links.bleachSpotify);
  await expect(
    toasts(page).filter({
      hasText: "You're offline. Changes can wait until the connection is back.",
    }),
  ).toBeVisible();
  await expect(capturing(page)).toHaveCount(0);

  // Nothing was kept to send once back.
  await context.setOffline(false);
  await live(page);
  await saved(page);
  await expect(capturing(page)).toHaveCount(0);
  await expect(grid(page, "Grunge")).toHaveCount(0);
});

test("a link pasted into a field is typed, not captured", async ({ page }) => {
  await signIn(page, accounts.captureField);
  await live(page);
  await inList(page, "Grunge");
  await page.keyboard.press("c");
  const field = page.getByRole("dialog", { name: "Add albums" }).getByRole("textbox", {
    name: "Links",
  });
  await field.focus();
  await page.evaluate((link) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", link);
    document.activeElement?.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }),
    );
  }, links.bleachSpotify);
  await page.keyboard.press("Escape");
  await expect(capturing(page)).toHaveCount(0);
  await expect(grid(page, "Grunge")).toHaveCount(0);
});

test("with an album open, a paste puts the link on it, with Undo; with none open, it adds an album", async ({
  page,
}) => {
  await signIn(page, accounts.capturePasted);
  await live(page);
  await inList(page, "Grunge");
  await paste(page, links.bleachSpotify);
  await expect(rowOf(page, "Grunge", "Bleach")).toContainText("1989");
  await saved(page);
  const editMode = page
    .getByRole("radiogroup", { name: "Mode" })
    .getByRole("radio", { name: "Edit" });
  await page.keyboard.press("e");
  await expect(editMode).not.toBeChecked();
  await rowOf(page, "Grunge", "Bleach").getByRole("gridcell").first().click();
  await expect(linksSection(page)).toBeVisible();

  // The link goes to its service's row, switching to Editing, and nothing is captured.
  await paste(page, "https://tidal.com/browse/album/1663133?u");
  await expect(linksSection(page).getByRole("link", { name: /Open in Tidal/ })).toHaveAttribute(
    "href",
    "https://tidal.com/album/1663133",
  );
  await expect(toasts(page).filter({ hasText: "Added the Tidal link" })).toBeVisible();
  await expect(editMode).toBeChecked();
  await expect(linksSection(page)).toContainText("Paste a link to add it to this album.");
  await expect(capturing(page)).toHaveCount(0);
  await expect(grid(page, "Grunge").getByRole("row").filter({ hasText: "Nirvana" })).toHaveCount(1);

  // Another link for a service the album has replaces it, with Undo.
  const spotify = linksSection(page).getByRole("link", { name: /Open in Spotify/ });
  await paste(page, links.bleachOtherSpotify);
  await expect(spotify).toHaveAttribute("href", links.bleachOtherSpotify);
  await toasts(page)
    .filter({ hasText: "Replaced the Spotify link" })
    .getByRole("button", { name: "Undo" })
    .click();
  await expect(spotify).toHaveAttribute("href", links.bleachSpotify);

  // A link that can't be the album's says why, and sends nothing.
  await paste(page, "https://open.spotify.com/artist/0kbYTNQb4Pb1rPbbaF0pT4");
  await expect(
    toasts(page).filter({ hasText: "This Spotify link doesn't name an album, track or playlist." }),
  ).toBeVisible();
  await expect(spotify).toHaveAttribute("href", links.bleachSpotify);
  await saved(page);

  // With the panel closed, a paste adds an album again.
  await page.keyboard.press("Escape");
  await expect(inspector(page)).toHaveCount(0);
  await paste(page, links.nevermindApple);
  await expect(rowOf(page, "Grunge", "Nevermind")).toContainText("1991");
  await saved(page);
  await page.reload();
  await live(page);
  await rowOf(page, "Grunge", "Bleach").getByRole("gridcell").first().click();
  await expect(linksSection(page).getByRole("link", { name: /Open in Tidal/ })).toBeVisible();
});

/** An album list (TS-137): Bleach by its fixture link, the others by links no fixture answers. */
const nirvana = (releaseDate = "1991-09-24") => ({
  artist: { name: "Nirvana" },
  albums: [
    {
      title: "Bleach",
      release_date: "1989-06-15",
      category: "studio_album",
      url: links.bleachSpotify,
      cover: { url: "https://covers.e2e.tonaris.test/bleach.jpg" },
    },
    {
      title: "Nevermind",
      release_date: releaseDate,
      category: "studio_album",
      url: "https://tidal.com/album/90000001",
    },
    {
      title: "MTV Unplugged in New York",
      release_date: "1994-11-01",
      category: "live_album",
      url: "https://tidal.com/browse/album/90000002",
    },
    {
      title: "Incesticide",
      release_date: "1992",
      category: "compilation",
      url: "https://tidal.com/album/90000003",
    },
  ],
});

test("an album list pasted onto a list is checked, offered as a checklist, and the chosen albums saved into it (TON-336)", async ({
  page,
}) => {
  await signIn(page, accounts.captureImport);
  await live(page);
  await inList(page, "Nirvana");
  await paste(page, links.bleachSpotify);
  await expect(rowOf(page, "Nirvana", "Bleach")).toContainText("1989");
  await saved(page);

  // A list that doesn't fit offers nothing, and says which album.
  await paste(page, JSON.stringify(nirvana("1991/09/24")));
  const dialog = page.getByRole("dialog", { name: "Add albums" });
  await expect(dialog.getByLabel("Links")).toHaveAccessibleDescription(
    `Album 2 ('Nevermind')'s release_date "1991/09/24" isn't a date like 2001, 2001-08 or 2001-08-28.`,
  );
  await expect(dialog.getByRole("list", { name: "Albums to add" })).toHaveCount(0);
  await expect(listField(dialog)).toHaveText(/Nirvana/);

  // Fixed, it is a checklist with every album ticked, and the one in the list marked.
  await dialog.getByLabel("Links").fill(JSON.stringify(nirvana(), null, 2));
  const checklist = dialog.getByRole("list", { name: "Albums to add" });
  await expect(dialog.getByRole("group", { name: "4 albums by Nirvana" })).toBeVisible();
  await expect(checklist.getByRole("checkbox", { checked: true })).toHaveCount(4);
  await expect(checklist.getByRole("listitem").filter({ hasText: "Bleach" })).toContainText(
    "In this list",
  );
  await expect(checklist.getByRole("listitem").filter({ hasText: "Unplugged" })).toContainText(
    "1994 · Live",
  );
  await checklist.getByRole("checkbox", { name: /Incesticide/ }).uncheck();
  await expect(dialog).toContainText("3 of 4 chosen");
  expect(await violations(page, '[role="dialog"]')).toEqual([]);
  await dialog.getByRole("button", { name: "Add 3 albums" }).click();
  await expect(dialog).toHaveCount(0);

  await expect(rowOf(page, "Nirvana", "Nevermind")).toContainText("1991");
  await expect(rowOf(page, "Nirvana", "MTV Unplugged in New York")).toContainText("1994");
  await expect(rowOf(page, "Nirvana", "Bleach")).toHaveCount(1);
  await expect(rowOf(page, "Nirvana", "Incesticide")).toHaveCount(0);
  await saved(page);
});
