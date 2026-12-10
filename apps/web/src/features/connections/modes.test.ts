// What the consent page and the setup steps say a mode allows (DS-85, TON-320).

import { expect, test } from "bun:test";

import type { ApprovalOperation } from "@tonaris/domain";

import { modeText } from "./modes";

/** How the Manage description names each operation that waits for approval (FR-10.6); `delete_albums` is TON-23's. */
const named: Record<Exclude<ApprovalOperation, "delete_albums">, string> = {
  delete_items: "deleting",
  delete_field: "deleting fields",
  remove_options: "removing used options",
  confirm_match: "adding an album when a link could be more than one",
  copy_share: "copying a folder or list shared with you",
};

test("Manage collection names every action that needs the owner's approval", () => {
  for (const words of Object.values(named)) expect(modeText.manage.description).toContain(words);
});
