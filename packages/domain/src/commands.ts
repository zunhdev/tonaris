// The commands a mutation runs (TS-20 step 4): authorization, invariants and field-level compare-and-set
// (TS-21), against a store the database layer implements inside the owner's write transaction (TS-02).
// A command decides; it never commits. Rejections change nothing (X-05). Each aggregate's commands live in its own
// module; `runCommand` sends every mutation to its command.

import { importAlbum } from "./album-import";
import { createAlbum, setArtwork, updateAlbum, type Album } from "./albums";
import { captureAlbum, type CaptureSource } from "./capture";
import type { CollectionStore } from "./collection-store";
import {
  colorContainer,
  createContainer,
  describeContainer,
  iconContainer,
  moveContainer,
  renameContainer,
  type Container,
} from "./containers";
import { deleteField } from "./field-deletion";
import {
  addFieldOption,
  changeFieldType,
  removeFieldOption,
  renameFieldOption,
} from "./field-options";
import { applyField, removeField, setFieldValue, type FieldValue } from "./field-values";
import { createField, renameField, type CustomField } from "./fields";
import { addMembership, removeMembership, type Membership } from "./memberships";
import type { Outcome } from "./outcomes";
import { removePerson, revokePerson } from "./people";
import { setOrder, type Position } from "./positions";
import type { Principal } from "./principals";
import { setAbout, setAvatarColor, setFavorites } from "./profiles";
import { removeLink, setLink, type PreparedLink, type ServiceLink } from "./service-links";
import { copyShare } from "./share-copy";
import {
  acceptInvitation,
  declineInvitation,
  inviteToShare,
  leaveShare,
  removeReference,
  resendInvitation,
  revokeGrant,
  saveLink,
  setDisplayName,
  setGrantRole,
  setShareLink,
  type Reference,
} from "./sharing";
import type { ChangeOp, Mutation, MutationName } from "./sync";
import { deleteAlbum, deleteContainer, purgeUnits, recoverUnit, type TrashUnit } from "./trash";
import {
  setDefaults,
  setHiddenServices,
  setServiceOrder,
  setLinkTarget,
  setView,
  type AccountDefaults,
  type ViewPrefs,
} from "./views";

/** A change for the account's log; the database layer gives it its `seq`. */
export type ChangeInput =
  | { entity: "album"; id: string; op: ChangeOp; data: Album | null }
  | { entity: "container"; id: string; op: ChangeOp; data: Container | null }
  | { entity: "membership"; id: string; op: ChangeOp; data: Membership | null }
  | { entity: "link"; id: string; op: ChangeOp; data: ServiceLink | null }
  | { entity: "field"; id: string; op: ChangeOp; data: CustomField | null }
  | { entity: "fieldValue"; id: string; op: ChangeOp; data: FieldValue | null }
  | { entity: "view"; id: string; op: ChangeOp; data: ViewPrefs | null }
  | { entity: "defaults"; id: string; op: ChangeOp; data: AccountDefaults }
  | { entity: "position"; id: string; op: ChangeOp; data: Position | null }
  | { entity: "trashUnit"; id: string; op: ChangeOp; data: TrashUnit | null }
  | { entity: "reference"; id: string; op: ChangeOp; data: Reference | null };

/** `result` is what the mutation reports in its `confirmed` outcome, if anything, such as `MembershipAddResult`. */
export type CommandResult =
  | { status: "applied"; changes: ChangeInput[]; result?: unknown }
  | Extract<Outcome, { status: "failed" | "conflict" | "needs_input" }>;

/**
 * `now` is the time a command records, such as when an album joined a list; the current time if absent. `capture`
 * is what the API found for an `album.capture` before the lock, and `link` how it read a `link.set`'s or an
 * `album.import`'s URL.
 */
export type CommandContext = {
  principal: Principal;
  store: CollectionStore;
  now?: Date;
  capture?: CaptureSource;
  link?: PreparedLink;
  /** For `share.setLink` turning a link on: its token's hash, prepared with the server's secret (TS-32). */
  shareLink?: { hash: Uint8Array };
  /**
   * The account whose write lock the change holds, when it was chosen without the record the mutation names, which
   * didn't exist yet (TS-20). Content of another's collection that appeared meanwhile is refused with
   * `lockedElsewhere`, and the database runs the change again under that collection's lock (TON-199).
   */
  lockedGuess?: string;
};

/** Each mutation, by its name. */
type MutationOf = { [M in Mutation as M["name"]]: M };

/** A command for each mutation, which it receives whole. */
type Handlers = {
  [N in MutationName]: (mutation: MutationOf[N], context: CommandContext) => Promise<CommandResult>;
};

/** What a mutation names whose owner it changes (FR-07.19): a folder or list, an album, or a Trash unit. */
export type MutationTarget = { kind: "container" | "album" | "unit"; id: string };

/** A folder or list a mutation names, if it names one. */
const container = (id: string | null | undefined): MutationTarget | undefined =>
  id === null || id === undefined ? undefined : { kind: "container", id };
const album = (id: string): MutationTarget => ({ kind: "album", id });

/**
 * The record whose owner's collection `mutation` changes, for the collection's content; none for what is the actor's
 * own: their preferences, references, sharing and account, Trash purges, and custom fields, which only their owner
 * changes (FR-07.20). Every mutation is listed, so a new one has to be placed here. The database takes the write lock
 * and the change log of that record's owner (TS-20), so an editor's change reaches the owner's devices (DRIFT-055).
 */
export function mutationTarget(mutation: Mutation): MutationTarget | undefined {
  switch (mutation.name) {
    case "container.create":
      return container(mutation.args.parentId);
    case "container.rename":
    case "container.move":
    case "container.describe":
    case "container.setColor":
    case "container.setIcon":
    case "container.delete":
      return container(mutation.args.id);
    case "album.create":
    case "album.capture":
    case "album.import":
      return container(mutation.args.listId);
    case "membership.add":
    case "membership.remove":
      return container(mutation.args.listId);
    case "album.update":
    case "album.setArtwork":
    case "album.delete":
      return album(mutation.args.id);
    case "link.set":
    case "link.remove":
    case "fieldValue.apply":
    case "fieldValue.set":
    case "fieldValue.remove":
      return album(mutation.args.albumId);
    case "trash.recover":
      return { kind: "unit", id: mutation.args.unitId };
    case "field.create":
    case "field.rename":
    case "field.changeType":
    case "field.addOption":
    case "field.renameOption":
    case "field.removeOption":
    case "field.delete":
    case "trash.purge":
    case "view.set":
    case "defaults.set":
    case "defaults.setLinkTarget":
    case "defaults.setHiddenServices":
    case "defaults.setServiceOrder":
    case "order.set":
    case "share.invite":
    case "share.setLink":
    case "share.setRole":
    case "share.resendInvitation":
    case "share.accept":
    case "share.decline":
    case "share.leave":
    case "share.revoke":
    case "share.saveLink":
    case "share.removeReference":
    case "share.copy":
    case "share.revokePerson":
    case "people.remove":
    case "account.setDisplayName":
    case "account.setAvatarColor":
    case "account.setAbout":
    case "account.setFavorites":
      return undefined;
    default:
      return mutation satisfies never;
  }
}

/** The command each mutation runs, in the order of `mutationSchema`. A mutation without one doesn't compile. */
const handlers = {
  "album.create": ({ args }, context) => createAlbum(args, context),
  "album.update": ({ args, base }, context) => updateAlbum(args, base, context),
  "album.setArtwork": ({ args, base }, context) => setArtwork(args, base, context),
  "album.capture": ({ args }, context) => captureAlbum(args, context.capture, context),
  "album.import": ({ args }, context) => importAlbum(args, context),
  "field.create": ({ args }, context) => createField(args, context),
  "field.rename": ({ args, base }, context) => renameField(args, base, context),
  "fieldValue.apply": ({ args }, context) => applyField(args, context),
  "fieldValue.set": ({ args, base }, context) => setFieldValue(args, base, context),
  "fieldValue.remove": ({ args }, context) => removeField(args, context),
  "field.changeType": ({ args, base }, context) => changeFieldType(args, base, context),
  "field.addOption": ({ args }, context) => addFieldOption(args, context),
  "field.renameOption": ({ args, base }, context) => renameFieldOption(args, base, context),
  "field.removeOption": ({ args }, context) => removeFieldOption(args, context),
  "field.delete": ({ args }, context) => deleteField(args, context),
  "container.create": ({ args }, context) => createContainer(args, context),
  "container.rename": ({ args, base }, context) => renameContainer(args, base, context),
  "container.move": ({ args, base }, context) => moveContainer(args, base, context),
  "container.describe": ({ args, base }, context) => describeContainer(args, base, context),
  "container.setColor": ({ args, base }, context) => colorContainer(args, base, context),
  "container.setIcon": ({ args, base }, context) => iconContainer(args, base, context),
  "container.delete": ({ args }, context) => deleteContainer(args, context),
  "trash.recover": ({ args }, context) => recoverUnit(args, context),
  "album.delete": ({ args }, context) => deleteAlbum(args, context),
  "trash.purge": ({ args }, context) => purgeUnits(args, context),
  "membership.add": ({ args }, context) => addMembership(args, context),
  "membership.remove": ({ args }, context) => removeMembership(args, context),
  "link.set": ({ args, base }, context) => setLink(args, base, context),
  "link.remove": ({ args, base }, context) => removeLink(args, base, context),
  "view.set": ({ args, base }, context) => setView(args, base, context),
  "defaults.set": ({ args, base }, context) => setDefaults(args, base, context),
  "order.set": ({ args, base }, context) => setOrder(args, base, context),
  "share.invite": ({ args }, context) => inviteToShare(args, context),
  "share.setLink": ({ args }, context) => setShareLink(args, context),
  "account.setDisplayName": ({ args }, context) => setDisplayName(args, context),
  "share.resendInvitation": ({ args }, context) => resendInvitation(args, context),
  "share.accept": ({ args }, context) => acceptInvitation(args, context),
  "share.decline": ({ args }, context) => declineInvitation(args, context),
  "share.leave": ({ args }, context) => leaveShare(args, context),
  "share.revoke": ({ args }, context) => revokeGrant(args, context),
  "share.saveLink": ({ args }, context) => saveLink(args, context),
  "share.removeReference": ({ args }, context) => removeReference(args, context),
  "defaults.setLinkTarget": ({ args, base }, context) => setLinkTarget(args, base, context),
  "defaults.setHiddenServices": ({ args, base }, context) => setHiddenServices(args, base, context),
  "defaults.setServiceOrder": ({ args, base }, context) => setServiceOrder(args, base, context),
  "share.setRole": ({ args }, context) => setGrantRole(args, context),
  "share.copy": ({ args }, context) => copyShare(args, context),
  "share.revokePerson": ({ args }, context) => revokePerson(args, context),
  "people.remove": ({ args }, context) => removePerson(args, context),
  "account.setAvatarColor": ({ args }, context) => setAvatarColor(args, context),
  "account.setAbout": ({ args }, context) => setAbout(args, context),
  "account.setFavorites": ({ args }, context) => setFavorites(args, context),
} satisfies Handlers;

/** Every mutation's name, in the order of `mutationSchema`: for tests that must cover each one. */
export const mutationNames: readonly string[] = Object.keys(handlers);

/** Runs `mutation`'s command; the name ties the mutation to its own handler. */
function run<N extends MutationName>(
  name: N,
  mutation: MutationOf[N],
  context: CommandContext,
): Promise<CommandResult> {
  const handler: Handlers[N] = handlers[name];
  return handler(mutation, context);
}

export function runCommand(mutation: Mutation, context: CommandContext): Promise<CommandResult> {
  return run(mutation.name, mutation, context);
}
