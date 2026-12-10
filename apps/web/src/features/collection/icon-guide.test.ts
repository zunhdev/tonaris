// The icon guide (FR-01.20, TON-333): what a folder's name and place suggest, what a search finds, and what a shelf
// holds. Suggestions never depend on stored data, so these are the promises the picker makes.

import { describe, expect, test } from "bun:test";

import { containerIcons } from "@tonaris/domain";

import { findIcons, guideFor, iconsOn, shelves, suggestionsOf, suitsOf } from "./icon-guide";

const about = (...path: string[]) => guideFor(path)?.label;

describe("what a folder is about", () => {
  test.each([
    [["Metal"], "Metal"],
    [["Death metal"], "Death metal"],
    // Inside a genre, half a name is enough.
    [["Metal", "Death"], "Death metal"],
    [["Metal", "Folk"], "Folk metal"],
    [["Folk"], "Folk"],
    [["Pop", "Indie"], "Indie pop"],
    [["Folk", "Indie"], "Indie folk"],
    [["Academic", "Classical"], "Classical era"],
    [["Electronic", "Jungle & UK Bass"], "Jungle and UK bass"],
    [["Rock", "60-s"], "1960s"],
    [["Метал", "Дум"], "Doom metal"],
    [["Summer 2026"], "Summer"],
    [["Sad jazz"], "Jazz"],
  ])("%p is about %p", (path, label) => {
    expect(about(...path)).toBe(label);
  });

  test("a name that says nothing is about what its folder is, and alone about nothing", () => {
    expect(about("Rock", "Led Zeppelin")).toBe("Rock");
    expect(about("Metal", "Death", "To sort")).toBe("Death metal");
    expect(about("To listen")).toBeUndefined();
    expect(about("—")).toBeUndefined();
  });

  test("an everyday word in a longer name counts only inside its own genre", () => {
    expect(about("Hard to find")).toBeUndefined();
    expect(about("House of Cards")).toBeUndefined();
    expect(about("Metal", "Raw black")).toBe("Black metal");
  });
});

describe("suggestions", () => {
  test("are the entry's own icons, topped up from its genre's, six at most", () => {
    expect(suggestionsOf({ label: "", shelf: "metal", icons: ["snail", "amp"] })).toEqual([
      "snail",
      "amp",
      "horns",
      "skull",
      "flying-v",
      "axe",
    ]);
    // A mood has no genre to borrow from.
    expect(suggestionsOf({ label: "", shelf: "moods", icons: ["moon"] })).toEqual(["moon"]);
  });

  test("every icon suits something, so each can be found and explained", () => {
    expect(containerIcons.filter((icon) => suitsOf(icon).length === 0)).toEqual([]);
    expect(suitsOf("skull").slice(0, 2)).toEqual(["Death metal", "Metal"]);
  });
});

describe("searching", () => {
  test("a genre finds what suits it, with its close relatives' icons after", () => {
    const found = findIcons("Death metal");
    expect(found?.entry?.label).toBe("Death metal");
    expect(found?.best.slice(0, 3)).toEqual(["skull", "coffin", "axe"]);
    expect(found?.related).toContain("sword");
    expect(found?.related.some((icon) => found.best.includes(icon))).toBe(false);
  });

  test.each([
    ["dea", "Death metal"],
    ["psychadelic", "Psychedelic rock"],
    ["R&B", "Soul and R&B"],
    ["hip-hop", "Rap"],
    ["80s", "1980s"],
    ["sad", "Sad songs"],
    ["панк", "Punk"],
    ["house", "House"],
  ])("%p is %p", (query, label) => {
    expect(findIcons(query)?.entry?.label).toBe(label);
  });

  test("a thing finds its drawings first", () => {
    expect(findIcons("skull")).toMatchObject({ entry: undefined, best: ["skull"] });
    expect(findIcons("skull")?.related).toContain("coffin");
    expect(findIcons("star")?.best[0]).toBe("star");
    expect(findIcons("forest")?.best).toEqual(["pine"]);
    expect(findIcons("guitar")?.best).toContain("acoustic-guitar");
  });

  test("the folder's own genre settles a name several share", () => {
    expect(findIcons("indie")?.entry?.label).toBe("Indie rock");
    expect(findIcons("indie", "pop")?.entry?.label).toBe("Indie pop");
  });

  test("nothing typed, or nothing known, finds nothing", () => {
    expect(findIcons("  ")).toBeUndefined();
    expect(findIcons("&")).toBeUndefined();
    expect(findIcons("qwerty")).toBeUndefined();
  });
});

test("a shelf holds each of its icons once, its best first", () => {
  for (const { id } of shelves) {
    const icons = iconsOn(id);
    expect(new Set(icons).size).toBe(icons.length);
    expect(icons.length).toBeGreaterThanOrEqual(10);
  }
  expect(iconsOn("country")[0]).toBe("cowboy-hat");
});
