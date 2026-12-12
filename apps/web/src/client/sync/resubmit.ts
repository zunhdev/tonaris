// Making a write's change again (DS-80, DS-84): **Retry** for a failure, **Apply mine** for a conflict, and a batch
// report's Retry and Retry all. The change goes through its collection like any edit, so it shows at once, is
// tracked, and takes its `base` from the record as it is now (TS-21). That is what resubmitting "against the current
// value" means: a conflict's attempt is applied over the newer value only because the person chose it (FR-09.4).
// Several writes are made again with one collection call per collection and operation, so a prerequisite and the
// writes that build on it travel in one batch, with their dependencies declared (FR-13.4). The old writes are
// dismissed once their changes are made again or turn out to be made already.

import {
  albumFields,
  containerOfView,
  fieldValueKey,
  membershipKey,
  positionKey,
  sameServices,
  servicesInOrder,
  sameValue,
  serviceLinkKey,
  unsetView,
  viewDefaultsFields,
  viewPrefsFields,
  type AccountDefaults,
  type Album,
  type AlbumImportArgs,
  type CaptureArgs,
  type Container,
  type CustomField,
  type FieldValue,
  type Membership,
  type Mutation,
  type ServiceLink,
  type ViewPrefs,
} from "@tonaris/domain";

import type { NewAlbumMetadata } from "./albums";
import type { SyncClient } from "./client";
import type { FieldWriteMetadata } from "./fields";
import type { SaveState } from "./save-states";
import { defaultsKey } from "./views";
import { sent } from "./writer";
import { diffFields } from "./writes";

/**
 * `sent`: the change went out as a new write. `unchanged`: the records already hold it, so nothing was sent.
 * `gone`: the record it changes no longer exists.
 */
export type Resubmitted = "sent" | "unchanged" | "gone";

type Collections = Pick<
  SyncClient,
  | "albums"
  | "containers"
  | "memberships"
  | "links"
  | "fields"
  | "fieldValues"
  | "views"
  | "defaults"
  | "positions"
  | "arrange"
  | "captures"
  | "imports"
  | "trash"
  | "trashUnits"
>;

type Call =
  | "album.insert"
  | "album.update"
  | "container.insert"
  | "container.update"
  | "entry.insert"
  | "entry.delete"
  | "link.insert"
  | "link.update"
  | "link.delete"
  | "field.insert"
  | "field.update"
  | "field.delete"
  | "value.insert"
  | "value.update"
  | "value.delete"
  | "view.insert"
  | "view.update"
  | "view.delete"
  | "defaults.update"
  | "order"
  | "capture"
  | "import"
  | "trash.delete"
  | "album.delete"
  | "trash.purge"
  | "trash.recover";

/** The collection calls that make the changes again, in the order of each call's first change. */
function plan() {
  const order: Call[] = [];
  return {
    order,
    /** New albums, each with the list a share's new album is made for (DRIFT-045). */
    albumInserts: [] as { album: Album; listId: string | undefined }[],
    albumUpdates: new Map<string, Partial<Album>>(),
    containerInserts: [] as Container[],
    containerUpdates: new Map<string, Partial<Container>>(),
    entryInserts: [] as Membership[],
    entryDeletes: [] as string[],
    linkInserts: [] as ServiceLink[],
    linkUpdates: new Map<string, Partial<ServiceLink>>(),
    linkDeletes: [] as string[],
    fieldInserts: [] as CustomField[],
    fieldUpdates: new Map<string, Partial<CustomField>>(),
    /** Each removed option's confirmed scope hash (FR-03.17). */
    fieldConfirmed: {} as Record<string, string>,
    /** Fields to delete, each with its confirmed scope hash (FR-03.18). */
    fieldDeletes: {} as Record<string, string>,
    valueInserts: [] as FieldValue[],
    valueUpdates: new Map<string, Partial<FieldValue>>(),
    valueDeletes: [] as string[],
    viewInserts: [] as ViewPrefs[],
    viewUpdates: new Map<string, Partial<ViewPrefs>>(),
    viewDeletes: [] as string[],
    /** Each move made again: one transaction each, as each was one move. */
    orders: [] as { viewKey: string; keys: Map<string, string | null> }[],
    defaultsUpdate: {} as Partial<AccountDefaults>,
    /** Folders and lists to move to Trash again, and units to recover again (TON-55). */
    trashDeletes: [] as string[],
    albumDeletes: [] as string[],
    purges: [] as string[],
    trashRecoveries: [] as { unitId: string; parentId?: string | null; name?: string }[],
    /** Captures sent again: one request each, as they were (TON-45). */
    captures: [] as CaptureArgs[],
    /** Imports sent again, as they were: together in one request (FR-02.13). */
    imports: [] as AlbumImportArgs[],
    /** Notes that `call` is needed; answers `sent`. */
    needs(call: Call): "sent" {
      if (!order.includes(call)) order.push(call);
      return "sent";
    },
  };
}

type Plan = ReturnType<typeof plan>;

/** Makes `state`'s change again through its collection, and dismisses `state` unless the record is gone. */
export function resubmit(
  client: Collections & Pick<SyncClient, "states">,
  state: SaveState,
): Resubmitted {
  return resubmitAll(client, [state])[0] ?? "unchanged";
}

/**
 * Makes the changes of `states` again, in their order, with one collection call per collection and operation; each
 * one not gone is dismissed. Answers each one's result, in order.
 */
export function resubmitAll(
  client: Collections & Pick<SyncClient, "states">,
  states: readonly SaveState[],
): Resubmitted[] {
  const planned = plan();
  const results = states.map((state) => remake(client, state.mutation, planned));
  for (const call of planned.order) make(client, planned, call);
  for (const [index, state] of states.entries()) {
    if (results[index] !== "gone") client.states.dismiss(state.mutation.mutationId);
  }
  return results;
}

/** Adds `mutation`'s change to `planned`, unless the records already hold it or its record is gone. */
function remake(
  {
    albums,
    containers,
    memberships,
    links,
    fields,
    fieldValues,
    views,
    defaults,
    positions,
    trashUnits,
  }: Collections,
  mutation: Mutation,
  planned: Plan,
): Resubmitted {
  /** Whether a view's record is gone: the root and Unsorted always exist. */
  const viewGone = (viewKey: string) => {
    const container = containerOfView(viewKey);
    return container !== undefined && !containers.has(container);
  };
  switch (mutation.name) {
    case "album.create": {
      if (albums.has(mutation.args.id)) return "unchanged";
      const { listId, ...album } = mutation.args;
      planned.albumInserts.push({ album: { ...album, artworkUrl: null }, listId });
      return planned.needs("album.insert");
    }
    case "album.setArtwork": {
      const { id, artworkUrl } = mutation.args;
      const current = albums.get(id);
      if (!current) return "gone";
      if (current.artworkUrl === artworkUrl) return "unchanged";
      planned.albumUpdates.set(id, { ...planned.albumUpdates.get(id), artworkUrl });
      return planned.needs("album.update");
    }
    case "album.update": {
      const { id, ...attempted } = mutation.args;
      const current = albums.get(id);
      if (!current) return "gone";
      const changes = diffFields(albumFields, current, attempted)?.args;
      if (!changes) return "unchanged";
      planned.albumUpdates.set(id, { ...planned.albumUpdates.get(id), ...changes });
      return planned.needs("album.update");
    }
    case "album.capture": {
      // Sent again as it was; an album saved under its ID means it was saved after all.
      if (albums.has(mutation.args.albumId)) return "unchanged";
      planned.captures.push(mutation.args);
      return planned.needs("capture");
    }
    case "album.import": {
      // Sent again as it was; an album saved under its ID means it was saved after all.
      if (albums.has(mutation.args.albumId)) return "unchanged";
      planned.imports.push(mutation.args);
      return planned.needs("import");
    }
    case "link.set":
    case "link.remove": {
      const { albumId, service } = mutation.args;
      if (!albums.has(albumId)) return "gone";
      const key = serviceLinkKey(albumId, service);
      const current = links.get(key);
      if (mutation.name === "link.remove") {
        if (!current) return "unchanged";
        planned.linkDeletes.push(key);
        return planned.needs("link.delete");
      }
      const { url } = mutation.args;
      if (current?.url === url) return "unchanged";
      if (!current) {
        planned.linkInserts.push({ albumId, service, url });
        return planned.needs("link.insert");
      }
      planned.linkUpdates.set(key, { url });
      return planned.needs("link.update");
    }
    case "field.create": {
      if (fields.has(mutation.args.id)) return "unchanged";
      planned.fieldInserts.push(mutation.args);
      return planned.needs("field.insert");
    }
    case "field.rename": {
      const current = fields.get(mutation.args.id);
      if (!current) return "gone";
      if (current.name === mutation.args.name) return "unchanged";
      planned.fieldUpdates.set(mutation.args.id, {
        ...planned.fieldUpdates.get(mutation.args.id),
        name: mutation.args.name,
      });
      return planned.needs("field.update");
    }
    case "field.delete": {
      if (!fields.has(mutation.args.id)) return "unchanged";
      planned.fieldDeletes[mutation.args.id] = mutation.args.scopeHash;
      return planned.needs("field.delete");
    }
    case "field.changeType":
    case "field.addOption":
    case "field.renameOption":
    case "field.removeOption": {
      const fieldId =
        mutation.name === "field.changeType" ? mutation.args.id : mutation.args.fieldId;
      const current = fields.get(fieldId);
      if (!current) return "gone";
      const update = planned.fieldUpdates.get(fieldId) ?? {};
      const options = update.options ?? current.options;
      let next: Partial<CustomField>;
      if (mutation.name === "field.changeType") {
        if ((update.type ?? current.type) === mutation.args.type) return "unchanged";
        next = { type: mutation.args.type };
      } else if (mutation.name === "field.addOption") {
        const { id, label } = mutation.args;
        if (options.some((option) => option.id === id)) return "unchanged";
        next = { options: [...options, { id, label }] };
      } else if (mutation.name === "field.renameOption") {
        const { optionId, label } = mutation.args;
        const option = options.find((each) => each.id === optionId);
        if (!option) return "gone";
        if (option.label === label) return "unchanged";
        next = {
          options: options.map((each) => (each.id === optionId ? { id: each.id, label } : each)),
        };
      } else {
        const { optionId, scopeHash } = mutation.args;
        if (!options.some((option) => option.id === optionId)) return "unchanged";
        if (scopeHash !== undefined) planned.fieldConfirmed[optionId] = scopeHash;
        next = { options: options.filter((option) => option.id !== optionId) };
      }
      planned.fieldUpdates.set(fieldId, { ...update, ...next });
      return planned.needs("field.update");
    }
    case "fieldValue.apply":
    case "fieldValue.set":
    case "fieldValue.remove": {
      const { albumId, fieldId } = mutation.args;
      if (!albums.has(albumId) || !fields.has(fieldId)) return "gone";
      const key = fieldValueKey(albumId, fieldId);
      const current = fieldValues.get(key);
      if (mutation.name === "fieldValue.remove") {
        if (!current) return "unchanged";
        planned.valueDeletes.push(key);
        return planned.needs("value.delete");
      }
      if (mutation.name === "fieldValue.apply") {
        if (current) return "unchanged";
        planned.valueInserts.push({ albumId, fieldId, value: null });
        return planned.needs("value.insert");
      }
      if (!current) return "gone";
      if (sameValue(current.value, mutation.args.value)) return "unchanged";
      planned.valueUpdates.set(key, { value: mutation.args.value });
      return planned.needs("value.update");
    }
    case "container.delete": {
      if (!containers.has(mutation.args.id)) return "unchanged";
      planned.trashDeletes.push(mutation.args.id);
      return planned.needs("trash.delete");
    }
    case "album.delete": {
      if (!albums.has(mutation.args.id)) return "unchanged";
      planned.albumDeletes.push(mutation.args.id);
      return planned.needs("album.delete");
    }
    // Sharing and the display name are sent from their dialog, never queued: nothing to remake (TON-65).
    case "share.invite":
    case "share.setLink":
    case "share.resendInvitation":
    case "share.accept":
    case "share.decline":
    case "share.leave":
    case "share.revoke":
    case "share.setRole":
    case "share.saveLink":
    case "share.removeReference":
    case "share.copy":
    case "share.revokePerson":
    case "people.remove":
    case "account.setDisplayName":
    case "account.setAvatarColor":
    case "account.setAbout":
    case "account.setFavorites":
      return "unchanged";
    case "trash.purge": {
      const left = mutation.args.unitIds.filter((unitId) => trashUnits.has(unitId));
      if (left.length === 0) return "unchanged";
      planned.purges.push(...left);
      return planned.needs("trash.purge");
    }
    case "trash.recover": {
      if (!trashUnits.has(mutation.args.unitId)) return "unchanged";
      planned.trashRecoveries.push(mutation.args);
      return planned.needs("trash.recover");
    }
    case "container.create": {
      if (containers.has(mutation.args.id)) return "unchanged";
      planned.containerInserts.push({
        ...mutation.args,
        description: null,
        color: null,
        icon: null,
      });
      return planned.needs("container.insert");
    }
    case "container.rename":
    case "container.move":
    case "container.describe":
    case "container.setColor":
    case "container.setIcon": {
      const { args } = mutation;
      const current = containers.get(args.id);
      if (!current) return "gone";
      let change: Partial<Container>;
      if ("name" in args) {
        if (current.name === args.name) return "unchanged";
        change = { name: args.name };
      } else if ("description" in args) {
        if (current.description === args.description) return "unchanged";
        change = { description: args.description };
      } else if ("color" in args) {
        if (current.color === args.color) return "unchanged";
        change = { color: args.color };
      } else if ("icon" in args) {
        if (current.icon === args.icon) return "unchanged";
        change = { icon: args.icon };
      } else {
        if (current.parentId === args.parentId) return "unchanged";
        change = { parentId: args.parentId };
      }
      planned.containerUpdates.set(args.id, {
        ...planned.containerUpdates.get(args.id),
        ...change,
      });
      return planned.needs("container.update");
    }
    case "view.set": {
      const { viewKey, ...attempted } = mutation.args;
      if (viewGone(viewKey)) return "gone";
      const saved = views.get(viewKey);
      const current = saved ?? unsetView(viewKey);
      const changes = diffFields(viewPrefsFields, current, attempted)?.args;
      if (!changes) return "unchanged";
      const target = { ...current, ...changes };
      if (viewPrefsFields.every((field) => target[field] === null)) {
        planned.viewDeletes.push(viewKey);
        return planned.needs("view.delete");
      }
      if (!saved) {
        planned.viewInserts.push(target);
        return planned.needs("view.insert");
      }
      planned.viewUpdates.set(viewKey, { ...planned.viewUpdates.get(viewKey), ...changes });
      return planned.needs("view.update");
    }
    case "defaults.set": {
      const current = defaults.get(defaultsKey);
      if (!current) return "gone";
      const changes = diffFields(viewDefaultsFields, current, mutation.args)?.args;
      if (!changes) return "unchanged";
      Object.assign(planned.defaultsUpdate, changes);
      return planned.needs("defaults.update");
    }
    case "defaults.setLinkTarget": {
      const current = defaults.get(defaultsKey);
      if (!current) return "gone";
      if (current.linkTarget === mutation.args.linkTarget) return "unchanged";
      planned.defaultsUpdate.linkTarget = mutation.args.linkTarget;
      return planned.needs("defaults.update");
    }
    case "defaults.setHiddenServices": {
      const current = defaults.get(defaultsKey);
      if (!current) return "gone";
      if (sameServices(current.hiddenServices, mutation.args.hiddenServices)) return "unchanged";
      planned.defaultsUpdate.hiddenServices = mutation.args.hiddenServices;
      return planned.needs("defaults.update");
    }
    case "defaults.setServiceOrder": {
      const current = defaults.get(defaultsKey);
      if (!current) return "gone";
      const order = servicesInOrder(mutation.args.serviceOrder);
      if (servicesInOrder(current.serviceOrder).join(",") === order.join(",")) return "unchanged";
      planned.defaultsUpdate.serviceOrder = order;
      return planned.needs("defaults.update");
    }
    case "order.set": {
      const { viewKey, keys } = mutation.args;
      if (viewGone(viewKey)) return "gone";
      const changed = new Map(
        Object.entries(keys).filter(
          ([itemId, key]) => (positions.get(positionKey(viewKey, itemId))?.key ?? null) !== key,
        ),
      );
      if (changed.size === 0) return "unchanged";
      planned.orders.push({ viewKey, keys: changed });
      return planned.needs("order");
    }
    case "membership.add":
    case "membership.remove": {
      const { listId, albumId } = mutation.args;
      const key = membershipKey(listId, albumId);
      if (mutation.name === "membership.add") {
        if (memberships.has(key)) return "unchanged";
        planned.entryInserts.push({ listId, albumId, addedAt: new Date().toISOString() });
        return planned.needs("entry.insert");
      }
      if (!memberships.has(key)) return "unchanged";
      planned.entryDeletes.push(key);
      return planned.needs("entry.delete");
    }
    default:
      return mutation satisfies never;
  }
}

/** Sets each row's planned changes on its draft; the drafts come in the order of the keys. */
function applyTo<Row>(rows: Map<string, Partial<Row>>) {
  return (drafts: Row[]) => {
    for (const [index, changes] of [...rows.values()].entries()) {
      const draft = drafts[index];
      if (draft) Object.assign(draft, changes);
    }
  };
}

/** Makes one call: one transaction, so one batch when it holds several changes. */
function make(
  {
    albums,
    containers,
    memberships,
    links,
    fields,
    fieldValues,
    views,
    defaults,
    arrange,
    captures,
    imports,
    trash,
    trashUnits,
  }: Collections,
  planned: Plan,
  call: Call,
): void {
  switch (call) {
    case "album.insert": {
      // One insert per list, each naming its list as the form did.
      const byList = Map.groupBy(planned.albumInserts, ({ listId }) => listId);
      for (const [listId, inserts] of byList) {
        const made = inserts.map(({ album }) => album);
        sent(
          albums.insert(
            made,
            listId === undefined ? undefined : { metadata: { listId } satisfies NewAlbumMetadata },
          ),
        );
      }
      return;
    }
    case "album.update":
      return sent(albums.update([...planned.albumUpdates.keys()], applyTo(planned.albumUpdates)));
    case "container.insert":
      return sent(containers.insert(planned.containerInserts));
    case "container.update":
      return sent(
        containers.update([...planned.containerUpdates.keys()], applyTo(planned.containerUpdates)),
      );
    case "entry.insert":
      return sent(memberships.insert(planned.entryInserts));
    case "entry.delete":
      return sent(memberships.delete(planned.entryDeletes));
    case "link.insert":
      return sent(links.insert(planned.linkInserts));
    case "link.update":
      return sent(links.update([...planned.linkUpdates.keys()], applyTo(planned.linkUpdates)));
    case "link.delete":
      return sent(links.delete(planned.linkDeletes));
    case "field.insert":
      return sent(fields.insert(planned.fieldInserts));
    case "field.update": {
      const metadata = { confirmed: planned.fieldConfirmed } satisfies FieldWriteMetadata;
      return sent(
        fields.update(
          [...planned.fieldUpdates.keys()],
          { metadata },
          applyTo(planned.fieldUpdates),
        ),
      );
    }
    case "field.delete": {
      const metadata = { confirmed: planned.fieldDeletes } satisfies FieldWriteMetadata;
      return sent(fields.delete(Object.keys(planned.fieldDeletes), { metadata }));
    }
    case "value.insert":
      return sent(fieldValues.insert(planned.valueInserts));
    case "value.update":
      return sent(
        fieldValues.update([...planned.valueUpdates.keys()], applyTo(planned.valueUpdates)),
      );
    case "value.delete":
      return sent(fieldValues.delete(planned.valueDeletes));
    case "view.insert":
      return sent(views.insert(planned.viewInserts));
    case "view.update":
      return sent(views.update([...planned.viewUpdates.keys()], applyTo(planned.viewUpdates)));
    case "view.delete":
      return sent(views.delete(planned.viewDeletes));
    case "defaults.update":
      return sent(
        defaults.update(defaultsKey, (draft) => {
          Object.assign(draft, planned.defaultsUpdate);
        }),
      );
    case "order":
      for (const { viewKey, keys } of planned.orders) sent(arrange(viewKey, keys));
      return;
    case "capture":
      captures.send(planned.captures);
      return;
    case "import":
      imports.send(planned.imports);
      return;
    case "trash.delete":
      return sent(trash.deleteContainers(planned.trashDeletes).transaction);
    case "album.delete":
      for (const id of planned.albumDeletes) sent(trash.deleteAlbum(id).transaction);
      return;
    case "trash.purge":
      return sent(trash.purge(planned.purges).transaction);
    case "trash.recover":
      for (const { unitId, ...choice } of planned.trashRecoveries) {
        const rootId = trashUnits.get(unitId)?.rootId ?? unitId;
        sent(trash.recover({ unitId, rootId }, choice).transaction);
      }
      return;
    default:
      return call satisfies never;
  }
}
