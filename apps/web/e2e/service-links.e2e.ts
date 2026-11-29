// Service links in a real browser (FR-06.2, FR-06.3; DS-46, DS-47): the inspector shows an album's links, each
// opening its page; in Editing mode it adds, replaces and removes them, refusing another service's link at the field,
// with Undo for a removal; and manual entry saves an album with its links, a playlist among them (TON-325), refusing a
// wrong one in its summary. The services turned off in Settings leave the panel's and the form's empty fields, while
// saved links stay (TON-138). Each test signs in with its own account.

import { accounts } from "./support/accounts";
import { signIn } from "./support/sign-in";
import { expect, test, type Page } from "./support/test";
import { added, album, created, live, saved, toasts, violations } from "./support/workspace";

test.use({ storageState: { cookies: [], origins: [] } });

const inspector = (page: Page) => page.getByRole("complementary", { name: "Album" });
const links = (page: Page) => inspector(page).getByRole("region", { name: "Links" });
const bleach = "https://open.spotify.com/album/1KQ1Pf4ikoK1jBbOtOHvOv";

test("the inspector shows an album's links, and Editing mode adds, replaces and removes them", async ({
  page,
}) => {
  await signIn(page, accounts.linksInspector);
  await live(page);
  const grunge = await created(page, "Grunge");
  const record = album("Bleach", { artistCredit: "Nirvana", originalYear: 1989 });
  await added(page, [record], grunge.id);
  await page.evaluate(
    async ({ albumId, url }) => {
      await window.tonarisSync?.links.insert({ albumId, service: "spotify", url }).when("settled");
    },
    { albumId: record.id, url: bleach },
  );
  await page.goto(`/l/${grunge.id}?album=${record.id}`);
  await live(page);

  const open = links(page).getByRole("link", { name: "Open in Spotify" });
  await expect(open).toHaveAttribute("href", bleach);
  await expect(open).toHaveAttribute("target", "_blank");
  await expect(links(page)).not.toContainText("Tidal");
  expect(await violations(page, "aside")).toEqual([]);

  await page.keyboard.press("e");
  // Another service's link is refused at the field, and nothing is sent.
  await links(page).getByRole("button", { name: "Add Tidal link" }).click();
  const tidal = links(page).getByRole("textbox", { name: "Tidal link" });
  await tidal.fill(bleach);
  await tidal.press("Enter");
  await expect(links(page)).toContainText("This is a Spotify link. Paste a Tidal link here.");
  await tidal.fill("https://listen.tidal.com/album/1663133?u");
  await tidal.press("Enter");
  // The stream brings the canonical URL.
  await expect(links(page).getByRole("link", { name: "Open in Tidal" })).toHaveAttribute(
    "href",
    "https://tidal.com/album/1663133",
  );

  await links(page).getByRole("button", { name: "Replace the Spotify link" }).click();
  const spotify = links(page).getByRole("textbox", { name: "Spotify link" });
  await expect(spotify).toHaveValue(bleach);
  await spotify.fill("https://open.spotify.com/intl-de/album/6jD6Wl5TgtrC8GJkplOtW9?si=abc");
  await spotify.press("Enter");
  await expect(links(page).getByRole("link", { name: "Open in Spotify" })).toHaveAttribute(
    "href",
    "https://open.spotify.com/album/6jD6Wl5TgtrC8GJkplOtW9",
  );

  await links(page).getByRole("button", { name: "Remove the Tidal link" }).click();
  await expect(links(page).getByRole("link", { name: "Open in Tidal" })).toHaveCount(0);
  const undo = toasts(page).filter({ hasText: "Removed the Tidal link" });
  await undo.getByRole("button", { name: "Undo" }).click();
  await expect(links(page).getByRole("link", { name: "Open in Tidal" })).toBeVisible();
  await saved(page);

  await page.reload();
  await live(page);
  await expect(links(page).getByRole("link", { name: "Open in Spotify" })).toHaveAttribute(
    "href",
    "https://open.spotify.com/album/6jD6Wl5TgtrC8GJkplOtW9",
  );
  await expect(links(page).getByRole("link", { name: "Open in Tidal" })).toBeVisible();
});

test("manual entry saves an album with its links, a playlist among them, and refuses another service's link", async ({
  page,
}) => {
  await signIn(page, accounts.linksEntry);
  await live(page);
  const grunge = await created(page, "Grunge");
  await page.goto(`/l/${grunge.id}`);
  await live(page);

  await page.getByRole("main").getByRole("button", { name: "Add album" }).click();

  // "Add album" opens capture; manual entry is a step further (DS-48).

  await page

    .getByRole("dialog", { name: "Add albums" })

    .getByRole("button", { name: "Enter manually" })

    .click();
  const form = page.getByRole("dialog", { name: "New album" });
  await form.getByRole("textbox", { name: "Title" }).fill("Bleach");
  await form.getByRole("textbox", { name: "Artist" }).fill("Nirvana");
  await form.getByRole("textbox", { name: "Original release year" }).fill("1989");
  const appleField = form.getByRole("textbox", { name: "Apple Music link" });
  await appleField.fill(bleach);
  // Leaving the field shows its problem.
  await appleField.press("Tab");
  await expect(form).toContainText("This is a Spotify link. Paste an Apple Music link here.");
  await form.getByRole("button", { name: "Add album" }).click();
  await expect(form.getByRole("alert")).toContainText("Check 1 field: Apple Music link.");

  await appleField.fill("");
  await form.getByRole("textbox", { name: "Spotify link" }).fill(`${bleach}?si=abc`);
  // A playlist, for an album its service has only in pieces (TON-325).
  await form
    .getByRole("textbox", { name: "Tidal link" })
    .fill("https://tidal.com/browse/playlist/B90223DF-7808-4C72-97E6-96915F350189?u");
  await form.getByRole("button", { name: "Add album" }).click();
  await expect(form).toHaveCount(0);
  await saved(page);

  await page
    .getByRole("grid", { name: "Grunge" })
    .getByRole("row")
    .filter({ hasText: "Bleach" })
    .getByRole("gridcell")
    .first()
    .click();
  await expect(links(page).getByRole("link", { name: "Open in Spotify" })).toHaveAttribute(
    "href",
    bleach,
  );
  await expect(links(page).getByRole("link", { name: "Open in Tidal" })).toHaveAttribute(
    "href",
    "https://tidal.com/playlist/b90223df-7808-4c72-97e6-96915f350189",
  );
});

test("the services turned off in Settings leave the panel and New album, while saved links stay", async ({
  page,
}) => {
  await signIn(page, accounts.linksChosen);
  await live(page);
  const grunge = await created(page, "Grunge");
  const record = album("Bleach", { artistCredit: "Nirvana", originalYear: 1989 });
  await added(page, [record], grunge.id);
  await page.evaluate(
    async ({ albumId }) => {
      await window.tonarisSync?.links
        .insert({
          albumId,
          service: "tidal",
          url: "https://tidal.com/album/1663133",
        })
        .when("settled");
    },
    { albumId: record.id },
  );

  // Settings → Preferences: every service starts on; Qobuz and Tidal go off.
  await page.goto("/settings/preferences");
  await live(page);
  const services = page.getByRole("region", { name: "Streaming services" });
  for (const name of ["Spotify", "Apple Music", "Qobuz", "Tidal"]) {
    // oxlint-disable-next-line no-await-in-loop
    await expect(services.getByRole("switch", { name })).toBeChecked();
  }
  await services.getByRole("switch", { name: "Qobuz" }).click();
  await services.getByRole("switch", { name: "Tidal" }).click();
  await expect(services.getByRole("switch", { name: "Tidal" })).not.toBeChecked();
  await saved(page);

  // After a reload, the panel in Editing offers Spotify and Apple Music, and keeps the saved Tidal link.
  await page.goto(`/l/${grunge.id}?album=${record.id}`);
  await live(page);
  await page.keyboard.press("e");
  await expect(links(page).getByRole("button", { name: "Add Spotify link" })).toBeVisible();
  await expect(links(page).getByRole("button", { name: "Add Apple Music link" })).toBeVisible();
  await expect(links(page).getByRole("button", { name: "Add Qobuz link" })).toHaveCount(0);
  await expect(links(page).getByRole("link", { name: "Open in Tidal" })).toBeVisible();

  // New album shows link fields only for the services that are on.
  await page.keyboard.press("Escape");
  await page.getByRole("main").getByRole("button", { name: "Add album" }).click();
  await page
    .getByRole("dialog", { name: "Add albums" })
    .getByRole("button", { name: "Enter manually" })
    .click();
  const form = page.getByRole("dialog", { name: "New album" });
  await expect(form.getByRole("textbox", { name: "Spotify link" })).toBeVisible();
  await expect(form.getByRole("textbox", { name: "Apple Music link" })).toBeVisible();
  await expect(form.getByRole("textbox", { name: /Qobuz|Tidal/ })).toHaveCount(0);
});
