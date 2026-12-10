// A folder's or list's menu in the sidebar, and Rename in the header (TON-117, DS-27): with the pointer, a row's ⋯
// opens New list and New folder, made inside a folder and beside a list (TON-120), then Rename, Move to…, Share…,
// Color, Icon… and Delete…, each running its shortcut's command on that row; from the keyboard, Shift+F10 opens the same menu, and
// Escape gives the focus back to the row. In Editing mode, the header's Rename opens the name's editor in the
// sidebar. The "+" beside Collection makes them at the top level. Each test signs in with its own account.

import { accounts } from "./support/accounts";
import { signIn } from "./support/sign-in";
import { expect, test, type Page } from "./support/test";
import { added, album, list, live, saved, toasts, violations } from "./support/workspace";

test.use({ storageState: { cookies: [], origins: [] } });

const tree = (page: Page) => page.getByRole("tree", { name: "Collection" });
const item = (page: Page, name: string) =>
  tree(page).getByRole("treeitem", { name: new RegExp(`^${name}\\b`) });
const menu = (page: Page, name: string) => page.getByRole("menu", { name: `Actions for ${name}` });

/** A folder and a list at the top level, saved. */
async function folderAndList(page: Page) {
  const folder = { ...list("Metal"), kind: "folder" as const };
  const doom = list("Doom");
  await page.evaluate(
    async (containers) => {
      await window.tonarisSync?.containers.insert(containers).when("settled");
    },
    [folder, doom],
  );
  return { folder, doom };
}

async function openMenu(page: Page, name: string) {
  const row = item(page, name);
  await row.hover();
  await row.locator('[data-slot="row-menu"]').click();
  await expect(menu(page, name)).toBeVisible();
}

test("a row's ⋯ renames, moves and deletes the folder or list it's on", async ({ page }) => {
  await signIn(page, accounts.rowMenu);
  await live(page);
  await folderAndList(page);
  await page.goto("/c");
  await live(page);

  // The ⋯ shows on hover only.
  await expect(item(page, "Doom").locator('[data-slot="row-menu"]')).toBeHidden();
  await openMenu(page, "Doom");
  await expect(menu(page, "Doom").getByRole("menuitem")).toHaveText([
    "New listN",
    "New folder⇧N",
    "RenameF2",
    "Move to…M",
    "Share…⇧S",
    "Color",
    "Icon…",
    "Delete…⌫",
  ]);
  expect(await violations(page, '[data-slot="dropdown-menu-content"]')).toEqual([]);

  // Rename: the name's editor, in place.
  await menu(page, "Doom")
    .getByRole("menuitem", { name: /^Rename/ })
    .click();
  const editor = tree(page).getByRole("textbox");
  await expect(editor).toHaveValue("Doom");
  await editor.fill("Funeral doom");
  await editor.press("Enter");
  await saved(page);
  await expect(item(page, "Funeral doom")).toBeVisible();

  // Move to…: the move dialog for that list.
  await openMenu(page, "Funeral doom");
  await menu(page, "Funeral doom")
    .getByRole("menuitem", { name: /^Move to/ })
    .click();
  const picker = page.getByRole("dialog", { name: "Move 'Funeral doom' to…" });
  await picker.getByRole("option", { name: "Metal", exact: true }).click();
  await saved(page);
  await expect(picker).toHaveCount(0);
  await item(page, "Metal").press("ArrowRight");
  await expect(item(page, "Funeral doom")).toHaveAttribute("aria-level", "2");

  // Delete…: a list goes to Trash at once, with Undo.
  await openMenu(page, "Funeral doom");
  await menu(page, "Funeral doom")
    .getByRole("menuitem", { name: /^Delete/ })
    .click();
  await expect(toasts(page).filter({ hasText: "1 list moved to Trash" })).toBeVisible();
  await expect(item(page, "Funeral doom")).toHaveCount(0);
});

test("Shift+F10 opens a row's menu, and Escape gives the focus back to the row", async ({
  page,
}) => {
  await signIn(page, accounts.rowMenuKeys);
  await live(page);
  await folderAndList(page);
  await page.goto("/c");
  await live(page);

  await item(page, "Metal").focus();
  await page.keyboard.press("Shift+F10");
  // The menu takes the focus once it's open; then the arrows move through its items.
  await expect(menu(page, "Metal")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menu(page, "Metal").getByRole("menuitem", { name: /^New list/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu(page, "Metal")).toHaveCount(0);
  await expect(item(page, "Metal")).toBeFocused();
});

test("in Editing mode, the header's Rename opens the name's editor in the sidebar", async ({
  page,
}) => {
  await signIn(page, accounts.headerRename);
  await live(page);
  const { doom } = await folderAndList(page);
  await page.goto(`/l/${doom.id}`);
  await live(page);
  const rename = page.getByRole("button", { name: "Rename", exact: true });
  await expect(rename).toHaveCount(0);

  await page.keyboard.press("e");
  await rename.click();
  const editor = tree(page).getByRole("textbox");
  await expect(editor).toBeFocused();
  await editor.fill("Drone doom");
  await editor.press("Enter");
  await saved(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Drone doom");
});

test("a folder's menu makes a new list inside it, a list's a folder beside it, and the \"+\" at the top", async ({
  page,
}) => {
  await signIn(page, accounts.rowMenuCreate);
  await live(page);
  // The list 'Doom' inside the folder 'Metal'.
  const folder = { ...list("Metal"), kind: "folder" as const };
  const doom = { ...list("Doom"), parentId: folder.id };
  await page.evaluate(
    async (containers) => {
      await window.tonarisSync?.containers.insert(containers).when("settled");
    },
    [folder, doom],
  );
  await page.goto(`/l/${doom.id}`);
  await live(page);
  const editor = tree(page).getByRole("textbox");

  // A folder's New list: inside it.
  await openMenu(page, "Metal");
  await menu(page, "Metal")
    .getByRole("menuitem", { name: /^New list/ })
    .click();
  await expect(editor).toBeFocused();
  await editor.fill("Sludge");
  await editor.press("Enter");
  await saved(page);
  await expect(item(page, "Sludge")).toHaveAttribute("aria-level", "2");

  // A list's New folder: beside it, in its folder.
  await openMenu(page, "Doom");
  await menu(page, "Doom")
    .getByRole("menuitem", { name: /^New folder/ })
    .click();
  await expect(editor).toBeFocused();
  await editor.fill("Drone");
  await editor.press("Enter");
  await saved(page);
  await expect(item(page, "Drone")).toHaveAttribute("aria-level", "2");

  // The "+" beside Collection: at the top level, though a list in 'Metal' is on view.
  await page.getByRole("button", { name: "New list or folder" }).click();
  const plus = page.getByRole("menu");
  await expect(plus.getByRole("menuitem")).toHaveText(["New list", "New folder"]);
  await plus.getByRole("menuitem", { name: "New list" }).click();
  await expect(editor).toBeFocused();
  await editor.fill("Later");
  await editor.press("Enter");
  await saved(page);
  await expect(item(page, "Later")).toHaveAttribute("aria-level", "1");
});

test("a folder's color from the ⋯ menu shows on it and what's inside; ⌘K's Color… sets a list's own (TON-175)", async ({
  page,
}) => {
  await signIn(page, accounts.rowMenuColors);
  await live(page);
  const metal = { ...list("Metal"), kind: "folder" as const };
  const doom = { ...list("Doom"), parentId: metal.id };
  await page.evaluate(
    async (containers) => {
      await window.tonarisSync?.containers.insert(containers).when("settled");
    },
    [metal, doom],
  );
  await added(page, [album("Nightfall", { originalYear: 1987 })], doom.id);
  await page.goto(`/l/${doom.id}`);
  await live(page);
  const icon = (name: string) => item(page, name).locator("svg[data-color]");

  // The ⋯ menu's Color submenu: Metal turns orange, and Doom, without a color of its own, takes it.
  await openMenu(page, "Metal");
  await menu(page, "Metal").getByRole("menuitem", { name: "Color" }).click();
  const colors = page.getByRole("menu", { name: "Color" });
  await expect(colors.getByRole("menuitemradio")).toHaveText([
    "None",
    "Red",
    "Orange",
    "Amber",
    "Green",
    "Teal",
    "Blue",
    "Violet",
    "Pink",
  ]);
  await expect(colors.getByRole("menuitemradio", { name: "None" })).toBeChecked();
  await colors.getByRole("menuitemradio", { name: "Orange" }).click();
  await expect(icon("Metal")).toHaveAttribute("data-color", "orange");
  await expect(icon("Doom")).toHaveAttribute("data-color", "orange");
  // Coloring is an edit, so Editing mode is on.
  await expect(page.getByRole("radio", { name: "Edit" })).toBeChecked();

  // ⌘K's Color… gives Doom its own.
  await item(page, "Doom").focus();
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Search" }).fill(">color");
  await page.getByRole("option", { name: /^Color…/ }).click();
  const dialog = page.getByRole("dialog", { name: "Color for Doom" });
  await expect(dialog.getByRole("button", { name: "Orange" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await dialog.getByRole("button", { name: "Teal" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(icon("Doom")).toHaveAttribute("data-color", "teal");
  await expect(icon("Metal")).toHaveAttribute("data-color", "orange");
  await saved(page);

  // The album panel's chip for Doom is tinted teal (16A); the colors are kept on reload.
  await page.reload();
  await live(page);
  await expect(icon("Doom")).toHaveAttribute("data-color", "teal");
  await page
    .getByRole("grid", { name: "Doom" })
    .getByRole("row")
    .filter({ hasText: "Nightfall" })
    .getByRole("gridcell")
    .first()
    .click();
  const chip = page
    .getByRole("complementary", { name: "Album" })
    .getByRole("region", { name: "Lists" })
    .getByRole("link", { name: "Doom" });
  await expect(chip).toHaveAttribute("data-color", "teal");
  expect(await violations(page, "aside")).toEqual([]);
});

test("a folder's icon from the ⋯ menu replaces its glyph, not its list's; ⌘K's Icon… gives the list one (TON-306)", async ({
  page,
}) => {
  await signIn(page, accounts.rowMenuIcons);
  await live(page);
  const metal = { ...list("Metal"), kind: "folder" as const, color: "orange" as const };
  const doom = { ...list("Doom"), parentId: metal.id };
  await page.evaluate(
    async (containers) => {
      await window.tonarisSync?.containers.insert(containers).when("settled");
    },
    [metal, doom],
  );
  // Doom's own page, so Metal is open in the tree.
  await page.goto(`/l/${doom.id}`);
  await live(page);
  const icon = (name: string) => item(page, name).locator("svg[data-color]");

  // The ⋯ menu's Icon… opens the picker, in Metal's color, with what suits metal first.
  await openMenu(page, "Metal");
  await menu(page, "Metal").getByRole("menuitem", { name: "Icon…" }).click();
  const picker = page.getByRole("dialog", { name: "Icon for Metal" });
  await picker
    .getByRole("group", { name: "Suggested for Metal" })
    .getByRole("button", { name: "Horns" })
    .click();
  await expect(picker).toHaveCount(0);
  // Horns replace Metal's folder glyph, in its color; Doom keeps the list glyph, in Metal's color.
  await expect(icon("Metal")).toHaveAttribute("data-icon", "horns");
  await expect(icon("Metal")).toHaveAttribute("data-color", "orange");
  await expect(icon("Doom")).not.toHaveAttribute("data-icon");
  await expect(icon("Doom")).toHaveAttribute("data-color", "orange");
  // Choosing an icon is an edit, so Editing mode is on.
  await expect(page.getByRole("radio", { name: "Edit" })).toBeChecked();

  // ⌘K's Icon… gives Doom its own.
  await item(page, "Doom").focus();
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Search" }).fill(">icon");
  await page.getByRole("option", { name: /^Icon…/ }).click();
  const forDoom = page.getByRole("dialog", { name: "Icon for Doom" });
  // It has no icon yet, so there is none to take away.
  await expect(forDoom.locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(forDoom.getByRole("button", { name: "No icon" })).toHaveCount(0);
  await forDoom.getByRole("button", { name: "Tolling bell" }).click();
  await expect(forDoom).toHaveCount(0);
  await expect(icon("Doom")).toHaveAttribute("data-icon", "bell");
  await saved(page);

  // Kept on reload; No icon brings Metal's folder glyph back.
  await page.reload();
  await live(page);
  await expect(icon("Metal")).toHaveAttribute("data-icon", "horns");
  await expect(icon("Doom")).toHaveAttribute("data-icon", "bell");
  await openMenu(page, "Metal");
  await menu(page, "Metal").getByRole("menuitem", { name: "Icon…" }).click();
  await expect(picker.getByRole("button", { name: "Horns" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await picker.getByRole("button", { name: "No icon" }).click();
  await expect(icon("Metal")).not.toHaveAttribute("data-icon");
  await saved(page);
});

test("the icon picker suggests from a folder's name and place, finds icons by genre, and is browsed by genre (TON-333)", async ({
  page,
}) => {
  await signIn(page, accounts.iconPicker);
  await live(page);
  const metal = {
    ...list("Metal"),
    kind: "folder" as const,
    color: "red" as const,
    icon: "horns" as const,
  };
  const black = { ...list("Black"), parentId: metal.id, icon: "pine" as const };
  const death = { ...list("Death"), parentId: metal.id };
  const later = list("To listen");
  await page.evaluate(
    async (containers) => {
      await window.tonarisSync?.containers.insert(containers).when("settled");
    },
    [metal, black, death, later],
  );
  await page.goto(`/l/${death.id}`);
  await live(page);
  const icon = (name: string) => item(page, name).locator("svg[data-icon]");
  const open = async (name: string) => {
    await openMenu(page, name);
    await menu(page, name).getByRole("menuitem", { name: "Icon…" }).click();
    return page.getByRole("dialog", { name: `Icon for ${name}` });
  };

  // "Death" inside Metal is death metal. Horns, which Metal has, come last and say so.
  const picker = await open("Death");
  const field = picker.getByRole("textbox", { name: "Search icons" });
  await expect(field).toBeFocused();
  const suggested = picker.getByRole("group", { name: "Suggested for Death metal" });
  await expect(suggested.getByRole("button")).toHaveText([
    "Skull",
    "Coffin",
    "Battle axe",
    "Snake",
    "Bat",
    "HornsUsed by Metal",
  ]);
  await expect(picker.locator('svg[data-color="red"]')).toHaveCount(6 + 33);
  expect(await violations(page, '[role="dialog"]')).toEqual([]);

  // ↓ leaves the search field for the icons, the arrow keys follow what is on screen, and ↑ goes back to it.
  // The foot names the focused icon and what it suits.
  await page.keyboard.press("ArrowDown");
  await expect(suggested.getByRole("button", { name: "Skull" })).toBeFocused();
  await expect(picker.locator('[data-slot="icon-name"]')).toHaveText("Skull");
  await expect(suggested.getByRole("button", { name: "Skull" })).toHaveAccessibleDescription(
    /^Death metal, Metal/,
  );
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(suggested.getByRole("button", { name: "Bat", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  const shelf = picker.getByRole("group", { name: "Metal", exact: true });
  await expect(shelf.getByRole("button").and(page.locator(":focus"))).toHaveCount(1);
  await page.keyboard.press("Home");
  await expect(suggested.getByRole("button", { name: "Skull" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(field).toBeFocused();

  // Enter takes nothing while nothing is typed. A genre finds its icons, and a miss keeps the folder's own.
  await page.keyboard.press("Enter");
  await expect(picker).toBeVisible();
  await field.fill("radiohead");
  await expect(picker.getByText("Nothing for “radiohead”.")).toBeVisible();
  await expect(suggested).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(picker).toBeVisible();
  await field.fill("dub techno");
  await expect(picker.getByRole("group", { name: "Suggested for Techno" })).toBeVisible();
  await expect(picker.getByRole("group", { name: "Related" })).toBeVisible();
  // So does what an icon draws.
  await field.fill("skull");
  await expect(
    picker.getByRole("group", { name: "Matches for “skull”" }).getByRole("button"),
  ).toHaveText(["Skull"]);
  expect(await violations(page, '[role="dialog"]')).toEqual([]);
  // Enter takes the first.
  await page.keyboard.press("Enter");
  await expect(picker).toHaveCount(0);
  await expect(icon("Death")).toHaveAttribute("data-icon", "skull");

  // A name that says nothing about music has no suggestions, and all 120 icons to browse, by kind.
  const plain = await open("To listen");
  await expect(plain.getByRole("combobox", { name: "Browse icons" })).toHaveValue("all");
  await expect(plain.getByRole("group", { name: /^Suggested/ })).toHaveCount(0);
  await expect(plain.locator("[data-choice]")).toHaveCount(120);
  await expect(plain.getByRole("group", { name: "Instruments" })).toBeVisible();
  // Or by genre.
  await plain.getByRole("combobox", { name: "Browse icons" }).selectOption("Jazz and blues");
  await plain
    .getByRole("group", { name: "Jazz and blues" })
    .getByRole("button", { name: "Saxophone" })
    .click();
  await expect(icon("To listen")).toHaveAttribute("data-icon", "saxophone");
  await saved(page);
});
