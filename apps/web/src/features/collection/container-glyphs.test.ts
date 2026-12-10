// The icon set (TON-306, TON-332): every icon the domain allows has its own drawing and name, and the picker's arrow keys move by what is on screen.

import { describe, expect, test } from "bun:test";

import { containerIcons } from "@tonaris/domain";

import { drawings } from "./container-drawings";
import { iconGlyphs, iconKinds, iconName } from "./container-glyphs";
import { movedTo } from "./container-icon";

describe("folder and list icons (TON-306, TON-332)", () => {
  test("every icon has its own drawing, glyph and name", () => {
    expect(Object.keys(iconGlyphs)).toEqual([...containerIcons]);
    const shapes = containerIcons.map((icon) => JSON.stringify(drawings[icon]));
    expect(new Set(shapes).size).toBe(containerIcons.length);
    expect(new Set(containerIcons.map(iconName)).size).toBe(containerIcons.length);
  });

  test("the kinds hold every icon once, in the domain's order", () => {
    expect(iconKinds.flatMap(({ icons }) => icons)).toEqual([...containerIcons]);
    expect(iconKinds.every(({ icons }) => icons.length > 0)).toBe(true);
  });
});

// Three wide tiles over two rows of five small icons, as suggestions sit over a shelf.
const tile = (column: number) => ({ left: column * 150, top: 0, width: 140 });
const small = (column: number, row: number) => ({
  left: column * 90,
  top: 100 + row * 42,
  width: 40,
});
const boxes = [
  ...[0, 1, 2].map((at) => tile(at)),
  ...[0, 1, 2, 3, 4].map((at) => small(at, 0)),
  ...[0, 1].map((at) => small(at, 1)),
];

describe("the picker's arrow keys", () => {
  test("left and right step through them, and stop at the ends", () => {
    expect(movedTo("ArrowRight", 2, boxes)).toBe(3);
    expect(movedTo("ArrowLeft", 3, boxes)).toBe(2);
    expect(movedTo("ArrowLeft", 0, boxes)).toBe(0);
    expect(movedTo("ArrowRight", 9, boxes)).toBe(9);
    expect(movedTo("Home", 6, boxes)).toBe(0);
    expect(movedTo("End", 0, boxes)).toBe(9);
  });

  test("up and down go to the nearest icon of the next row, whatever its columns", () => {
    // The middle tile's centre is 220: the third icon's is 200, the fourth's 290.
    expect(movedTo("ArrowDown", 1, boxes)).toBe(5);
    expect(movedTo("ArrowDown", 7, boxes)).toBe(9);
    expect(movedTo("ArrowUp", 9, boxes)).toBe(4);
    expect(movedTo("ArrowUp", 7, boxes)).toBe(2);
    expect(movedTo("ArrowDown", 8, boxes)).toBe(8);
  });

  test("up from the first row leaves for the search field, and other keys are not moves", () => {
    expect(movedTo("ArrowUp", 1, boxes)).toBe(-1);
    expect(movedTo("Enter", 4, boxes)).toBeUndefined();
    expect(movedTo("ArrowRight", -1, boxes)).toBeUndefined();
  });
});
