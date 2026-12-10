// The approval-gated tools (TS-63, TS-64, FR-10.6), offered to Manage collection connections: deleting folders,
// lists and albums to Trash, deleting a field for good, removing options albums choose, confirming which album a
// link is, and copying a share into the collection (FR-07.22). The first call stores the exact scope and answers `needs_approval` with a link to Tonaris's approval page
// (DS-87), and the agent relays its summary to the owner. Called again with the approvalId, the tool runs the app's own
// commands, only while the owner's approval holds for exactly that scope. Sharing effects are part of what the owner
// sees (FR-07.14). Permission alone never stands in for an approval.

import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import {
  activeListName,
  copyApprovalScope,
  deletionTargets,
  fieldDeletionIn,
  findApproval,
  optionRemovalsIn,
  readCopyApprovalScope,
  savedAlbumOfReleaseGroup,
  sharedDeletionTargets,
  sharedMatchTarget,
  type Database,
  type Transaction,
} from "@tonaris/db";
import {
  fieldDeletionApprovalScope,
  itemsDeletionScope,
  matchScope,
  maxBatchItems,
  maxFieldOptions,
  optionsRemovalScope,
  type ApprovalScope,
  type McpPrincipal,
} from "@tonaris/domain";

import { gated, readScope, type GatedAnswer, type GatedRequest } from "./approvals";
import {
  agentOutcome,
  answerWritten,
  failed,
  idempotencyKeyInput,
  idsInput,
  keyReused,
  result,
  tooMany,
  uuidInput as uuid,
} from "./results";
import type { McpWriter, PlannedItem } from "./writes";

const gatedHints = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: false,
} as const;

const approvalId = uuid
  .optional()
  .describe(
    "The approvalId from this tool's earlier needs_approval answer, once the owner approved it in Tonaris.",
  );

const idempotencyKey = idempotencyKeyInput
  .optional()
  .describe(
    "As for the other writes: send the same key again to retry the approved change safely.",
  );

/** How every gated tool's description explains the round trip. */
const roundTrip =
  "This needs the owner's approval in Tonaris: the first call returns status needs_approval with a summary, what happens, and a link. Show them to the user and ask them to approve there. Once they have, call again with the same arguments and the approvalId; check it first with get_approval if unsure. Tonaris checks the approval itself, and asks again if what this does changed meanwhile; never call again claiming an approval the user didn't give.";

export type GatedToolsContext = {
  db: Database;
  principal: McpPrincipal;
  writer: McpWriter;
  webOrigin: string;
};

export function registerGatedTools(
  server: McpServer,
  { db, principal, writer, webOrigin }: GatedToolsContext,
): void {
  // The person acting. Their own collection is `ownerId: userId`; a share's is its owner's (DRIFT-024).
  const { userId } = principal;
  const context = { db, principal, writer, webOrigin };

  /** Answers a gated tool: its approval to ask for, or the changes it made with their outcomes. */
  async function answer(
    request: GatedRequest,
    targets: (approved: ApprovalScope) => Record<string, unknown>[],
  ) {
    let approved: ApprovalScope | undefined;
    const answered: GatedAnswer = await gated(context, {
      ...request,
      plan: (ids, scope) => {
        approved = scope;
        return request.plan(ids, scope);
      },
    });
    if (answered.status === "needs_approval") {
      return result(
        `Waiting for the owner's approval: ${answered.summary}. Ask them to approve at ${answered.url}, then call again with approvalId ${answered.approvalId}.${answered.note ? ` ${answered.note}` : ""}`,
        answered,
      );
    }
    if (answered.status === "declined") {
      return result("The owner declined. Nothing changed.", answered);
    }
    if (answered.status === "failed") return failed(answered.code, answered.message);
    return answerWritten(answered, approved ? targets(approved) : [], { status: "ran" });
  }

  server.registerTool(
    "delete_items",
    {
      title: "Delete to Trash",
      description: `Moves folders (with everything inside them), lists and albums to Trash, where they can be recovered for 30 days. Albums in deleted lists stay in the collection, in their other lists or Unsorted; a deleted album leaves every list. Whoever the content is shared with no longer sees it. ${roundTrip}`,
      inputSchema: z.object({
        containerIds: z
          .array(uuid)
          .max(maxBatchItems)
          .optional()
          .describe("Folders and lists to delete."),
        albumIds: z.array(uuid).max(maxBatchItems).optional().describe("Albums to delete."),
        approvalId,
        idempotencyKey,
      }),
      annotations: gatedHints,
    },
    async (args) => {
      const containerIds = args.containerIds ?? [];
      const albumIds = args.albumIds ?? [];
      if (containerIds.length + albumIds.length === 0) {
        return failed("validation_failed", "Name the folders, lists or albums to delete.");
      }
      if (containerIds.length + albumIds.length > maxBatchItems) {
        return tooMany(maxBatchItems, "items");
      }
      return answer(
        {
          tool: "delete_items",
          operation: "delete_items",
          args,
          missing: "None of these is in the collection; they may already be in Trash.",
          scope: async (tx) => {
            const own = await deletionTargets(tx, { ownerId: userId, albumIds, containerIds });
            // And what the person edits in others' shares, as they may know it (FR-07.20; TON-200).
            const shared = await sharedDeletionTargets(tx, {
              userId,
              albumIds,
              containerIds,
            });
            const targets = {
              ...own,
              albums: [...own.albums, ...shared.albums],
              containers: [...own.containers, ...shared.containers],
            };
            return targets.albums.length + targets.containers.length === 0
              ? undefined
              : itemsDeletionScope(targets);
          },
          plan: ({ record }, approved) => [
            ...(approved.containers ?? []).map((container): PlannedItem => ({
              name: "container.delete",
              args: { id: container.id, unitId: record(`unit:${container.id}`) },
            })),
            ...approved.albums.map((album): PlannedItem => ({
              name: "album.delete",
              args: { id: album.id, unitId: record(`unit:${album.id}`) },
            })),
          ],
        },
        (approved) => [
          ...(approved.containers ?? []).map((container) => ({ containerId: container.id })),
          ...approved.albums.map((album) => ({ albumId: album.id })),
        ],
      );
    },
  );

  server.registerTool(
    "delete_field",
    {
      title: "Delete a custom field for good",
      description: `Deletes a custom field permanently, with its options and every album's value, in Trash too. It can't be undone, even for a field no album uses. ${roundTrip}`,
      inputSchema: z.object({ fieldId: uuid, approvalId, idempotencyKey }),
      annotations: gatedHints,
    },
    async (args) =>
      answer(
        {
          tool: "delete_field",
          operation: "delete_field",
          args,
          missing: "There is no such custom field.",
          scope: async (tx) => {
            const deletion = await fieldDeletionIn(tx, userId, args.fieldId);
            return deletion && fieldDeletionApprovalScope(deletion);
          },
          plan: (_, approved) => [
            {
              name: "field.delete",
              args: { id: args.fieldId, scopeHash: approved.checks?.[0] ?? "" },
            },
          ],
        },
        () => [{ fieldId: args.fieldId }],
      ),
  );

  /** The scope of removing `optionIds`, read in `tx`; undefined if any isn't an option of the owner's field. */
  const removalScope = async (tx: Transaction, fieldId: string, optionIds: readonly string[]) => {
    const found = await optionRemovalsIn(tx, userId, fieldId, optionIds);
    return found && optionsRemovalScope(found.field, found.removals);
  };

  server.registerTool(
    "remove_options",
    {
      title: "Remove options from a choice field",
      description: `Removes options from a single- or multiple-choice field. Options no album chooses are removed at once. If any is chosen, in Trash too, removing them clears them from those albums, so the whole removal needs approval: ${roundTrip}`,
      inputSchema: z.object({
        fieldId: uuid,
        optionIds: idsInput(maxFieldOptions),
        approvalId,
        idempotencyKey,
      }),
      annotations: gatedHints,
    },
    async (args) => {
      if (!args.approvalId) {
        const scope = await readScope(db, (tx) => removalScope(tx, args.fieldId, args.optionIds));
        if (!scope) return failed("not_found", "These aren't all options of one of your fields.");
        // Unused options are an ordinary change (FR-10.4); one becoming used meanwhile fails as field_in_use.
        if ((scope.field?.albums ?? 0) + (scope.field?.inTrash ?? 0) === 0) {
          const written = await writer.write(principal, {
            tool: "remove_options",
            args,
            idempotencyKey: args.idempotencyKey,
            plan: () =>
              args.optionIds.map((optionId) => ({
                name: "field.removeOption",
                args: { fieldId: args.fieldId, optionId },
              })),
          });
          if (written.status === "key_reused") return keyReused();
          return answerWritten(
            written,
            args.optionIds.map((optionId) => ({ optionId })),
            { status: "ran" },
          );
        }
      }
      return answer(
        {
          tool: "remove_options",
          operation: "remove_options",
          args,
          missing: "These aren't all options of one of your fields.",
          scope: (tx) => removalScope(tx, args.fieldId, args.optionIds),
          plan: (_, approved) =>
            (approved.options ?? []).map((option, index) => ({
              name: "field.removeOption",
              args: {
                fieldId: args.fieldId,
                optionId: option.id,
                scopeHash: approved.checks?.[index] ?? "",
              },
            })),
        },
        (approved) => (approved.options ?? []).map((option) => ({ optionId: option.id })),
      );
    },
  );

  server.registerTool(
    "confirm_match",
    {
      title: "Confirm which album a link is",
      description: `After add_albums answered need match for a link, confirms which of its candidates the album is, by releaseGroupId, and adds it, optionally into a list. A candidate the user already has joins that album instead of making a new one. ${roundTrip}`,
      inputSchema: z.object({
        link: z.string(),
        releaseGroupId: uuid.describe("The chosen candidate's releaseGroupId."),
        listId: uuid.nullable().optional().describe("The list to put it in; Unsorted if left out."),
        approvalId,
        idempotencyKey,
      }),
      annotations: { ...gatedHints, destructiveHint: false, openWorldHint: true },
    },
    async (args) => {
      const listId = args.listId ?? null;
      let title: string | undefined;
      if (args.approvalId) {
        const approval = await findApproval(db, args.approvalId);
        title = approval?.scope.match?.title;
      } else {
        // Ask the link's candidates again, so the owner sees Tonaris's names for them, not the agent's.
        const probe = await writer.write(principal, {
          tool: "confirm_match:probe",
          args: { link: args.link, listId },
          idempotencyKey: undefined,
          plan: ({ record }) => [
            { name: "album.capture", args: { albumId: record("album"), link: args.link, listId } },
          ],
        });
        const outcome = probe.status === "ran" ? probe.items[0]?.outcome : undefined;
        if (outcome?.status !== "needs_input" || outcome.need !== "match") {
          return result(
            outcome?.status === "confirmed"
              ? "This link needed no choice: it was added."
              : "This link doesn't need a choice of album now.",
            { status: "no_choice", outcome: outcome && agentOutcome(outcome, []) },
            outcome?.status !== "confirmed",
          );
        }
        const candidate = z
          .array(z.looseObject({ releaseGroupId: z.string(), title: z.string() }))
          .parse(outcome.candidates)
          .find((each) => each.releaseGroupId === args.releaseGroupId);
        if (!candidate) {
          return failed(
            "validation_failed",
            "That isn't one of this link's candidates. Use a releaseGroupId add_albums offered.",
          );
        }
        title = candidate.title;
      }
      const chosen = title;
      if (chosen === undefined)
        return failed("not_found", "There is no such approval for this change.");
      return answer(
        {
          tool: "confirm_match",
          operation: "confirm_match",
          args,
          missing: "That list isn't in the collection.",
          outsideLock: true,
          scope: async (tx) => {
            const { releaseGroupId } = args;
            const own =
              listId === null ? null : await activeListName(tx, { ownerId: userId, listId });
            // Or a list of a share the person edits, as they may know it (FR-07.20; TON-200).
            const target =
              own === undefined && listId !== null
                ? await sharedMatchTarget(tx, { userId, listId, releaseGroupId })
                : undefined;
            const listName = own === undefined ? target?.listName : own;
            if (listName === undefined) return undefined;
            const saved = target
              ? target.saved
              : await savedAlbumOfReleaseGroup(tx, { ownerId: userId, releaseGroupId });
            return matchScope(
              {
                link: args.link,
                releaseGroupId: args.releaseGroupId,
                title: chosen,
                listId,
                listName,
              },
              saved,
            );
          },
          plan: ({ record }) => [
            {
              name: "album.capture",
              args: {
                albumId: record("album"),
                link: args.link,
                listId,
                releaseGroupId: args.releaseGroupId,
              },
            },
          ],
        },
        () => [{ link: args.link }],
      );
    },
  );

  server.registerTool(
    "copy_shared",
    {
      title: "Copy a shared folder or list into the collection",
      description: `Copies a folder or list shared with the user (see list_shared_with_me) into their own collection, with the folders, lists and albums inside it: a one-time copy that is then simply theirs. Albums they already have, by MusicBrainz release group or a service link, join the copied lists instead of being duplicated; where the user can edit the share, custom fields map onto theirs by name and type, created when missing; a copy of a share they can only view has no custom fields. It is all or nothing: over a limit, nothing is copied. ${roundTrip}`,
      inputSchema: z.object({
        containerId: uuid.describe("The shared folder or list to copy, or one inside a share."),
        parentId: uuid
          .optional()
          .describe("One of the user's folders to copy it into; the top level when omitted."),
        name: z
          .string()
          .optional()
          .describe("A name for the copy, when the original's is taken where it goes."),
        approvalId,
        idempotencyKey,
      }),
      annotations: { ...gatedHints, destructiveHint: false },
    },
    async (args) => {
      const target = {
        ownerId: userId,
        containerId: args.containerId,
        parentId: args.parentId ?? null,
        name: args.name,
      };
      // Nothing to approve when it can't be copied, or wouldn't fit (FR-07.22).
      const now = await readCopyApprovalScope(db, target);
      if ("code" in now) {
        return now.code === "not_found"
          ? failed("not_found", now.detail)
          : failed("validation_failed", now.detail);
      }
      const problems = now.copy?.preview.problems ?? [];
      if (problems.length > 0) {
        return failed("limit_exceeded", `Nothing would be copied. ${problems.join(" ")}`);
      }
      return answer(
        {
          tool: "copy_shared",
          operation: "copy_share",
          args,
          missing: "This shared folder or list isn't available.",
          scope: async (tx) => {
            const scope = await copyApprovalScope(tx, target);
            return "code" in scope ? undefined : scope;
          },
          plan: ({ record }, approved) => [
            {
              name: "share.copy",
              args: {
                containerId: args.containerId,
                copyId: record("copy"),
                parentId: approved.copy?.parentId ?? null,
                name: approved.copy?.copyName ?? "",
              },
            },
          ],
        },
        () => [{ containerId: args.containerId }],
      );
    },
  );
}
