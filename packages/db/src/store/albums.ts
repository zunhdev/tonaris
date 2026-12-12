// The store's albums and Trash (TS-11, TS-13, TS-15; FR-01.11–FR-01.17, FR-14): album records with their search keys
// and provenance, their entries and service links, and Trash units, purged with what they hold.

import { and, asc, count, eq, exists, inArray, isNotNull, isNull, sql } from "drizzle-orm";

import type { CollectionStore, StreamingService } from "@tonaris/domain";

import { albumsOfReleaseGroupIn, applyPlan, findCaptureTarget } from "../album-writes";
import type { Executor, Transaction } from "../client";
import {
  albumColumns,
  albumSearchKeys,
  containerColumns,
  membershipColumns,
  membershipOf,
  serviceLinkColumns,
  storedUnitColumns,
} from "../columns";
import { valuesOfAlbums } from "../field-values";
import { recordInLedger } from "../ledger";
import { recordUserValues, userEntries, writeProvenance } from "../provenance";
import {
  albumFieldValues,
  albums,
  albumServiceLinks,
  containers,
  memberships,
  spentUnitIds,
  trashUnits,
} from "../schema";
import { findLinkedAlbum } from "../service-links";
import { purgeRows } from "../teardowns";

/** The album, whoever owns it, in Trash or not. */
export async function findAlbumIn(db: Executor, id: string) {
  const [row] = await db
    .select({ ...albumColumns, ownerId: albums.ownerId, trashedAt: albums.trashedAt })
    .from(albums)
    .where(eq(albums.id, id));
  if (!row) return undefined;
  const { trashedAt, ...album } = row;
  return { ...album, trashed: trashedAt !== null };
}

/** The album's link for `service`, if it has one. */
export async function findServiceLinkIn(db: Executor, albumId: string, service: StreamingService) {
  const [row] = await db
    .select({ ...serviceLinkColumns, entityId: albumServiceLinks.entityId })
    .from(albumServiceLinks)
    .where(and(eq(albumServiceLinks.albumId, albumId), eq(albumServiceLinks.service, service)));
  return row;
}

/** Albums, their entries and links, and Trash units, on `tx`. */
export function albumStore(tx: Transaction) {
  return {
    findAlbum: (id) => findAlbumIn(tx, id),
    // A copy of a share's albums (FR-07.22): those outside Trash, with release groups, links and values.
    async copyAlbums(albumIds) {
      if (albumIds.length === 0) return { albums: [], links: [], values: [] };
      const ids = [...albumIds];
      const rows = await tx
        .select({ ...albumColumns, releaseGroupId: albums.mbReleaseGroupId })
        .from(albums)
        .where(and(inArray(albums.id, ids), isNull(albums.trashedAt)))
        .orderBy(asc(albums.id));
      const active = rows.map((row) => row.id);
      if (active.length === 0) return { albums: [], links: [], values: [] };
      const links = await tx
        .select({
          albumId: albumServiceLinks.albumId,
          service: albumServiceLinks.service,
          url: albumServiceLinks.url,
          entityId: albumServiceLinks.entityId,
        })
        .from(albumServiceLinks)
        .where(inArray(albumServiceLinks.albumId, active));
      return { albums: rows, links, values: await valuesOfAlbums(tx, active) };
    },
    // The owner's albums outside Trash as TS-44 knows them.
    async albumIdentities(ownerId) {
      const rows = await tx
        .select({ id: albums.id, releaseGroupId: albums.mbReleaseGroupId })
        .from(albums)
        .where(and(eq(albums.ownerId, ownerId), isNull(albums.trashedAt)));
      const links = await tx
        .select({
          albumId: albumServiceLinks.albumId,
          service: albumServiceLinks.service,
          entityId: albumServiceLinks.entityId,
        })
        .from(albumServiceLinks)
        .innerJoin(albums, eq(albums.id, albumServiceLinks.albumId))
        .where(and(eq(albumServiceLinks.ownerId, ownerId), isNull(albums.trashedAt)));
      const byAlbum = Map.groupBy(links, (link) => link.albumId);
      return rows.map(({ id, releaseGroupId }) => ({
        id,
        releaseGroupId,
        links: (byAlbum.get(id) ?? []).map(({ service, entityId }) => ({ service, entityId })),
      }));
    },
    async insertAlbum({ ownerId, id, ...values }, origin) {
      await tx.insert(albums).values({
        id,
        ownerId,
        ...values,
        ...(origin ? { mbReleaseGroupId: origin.releaseGroupId } : {}),
        ...albumSearchKeys(values),
      });
      // A new album has no rows to clear.
      await writeProvenance(tx, id, origin ? origin.provenance : userEntries(values));
    },
    async updateAlbum(id, values) {
      await tx
        .update(albums)
        .set({
          ...values,
          ...albumSearchKeys(values),
        })
        .where(eq(albums.id, id));
      await recordUserValues(tx, id, values);
    },
    findCaptureTarget: (id) => findCaptureTarget(tx, id),
    albumsOfReleaseGroup: (ownerId, releaseGroupId) =>
      albumsOfReleaseGroupIn(tx, ownerId, releaseGroupId),
    fillAlbum: (id, plan) => applyPlan(tx, id, plan),
    async reactivateAlbum(id) {
      const [album] = await tx
        .select({ trashUnitId: albums.trashUnitId })
        .from(albums)
        .where(eq(albums.id, id));
      await tx.update(albums).set({ trashedAt: null, trashUnitId: null }).where(eq(albums.id, id));
      // An album's own unit holds only it (TS-13), so it goes with the album's return.
      if (album?.trashUnitId) {
        await tx
          .delete(trashUnits)
          .where(
            and(
              eq(trashUnits.id, album.trashUnitId),
              eq(trashUnits.kind, "album"),
              eq(trashUnits.rootId, id),
            ),
          );
      }
      const left = await tx
        .delete(memberships)
        .where(
          and(
            eq(memberships.albumId, id),
            exists(
              tx
                .select({ one: sql`1` })
                .from(containers)
                .where(and(eq(containers.id, memberships.listId), isNull(containers.trashedAt))),
            ),
          ),
        )
        .returning({ listId: memberships.listId });
      return { left: left.map((row) => row.listId), unitId: album?.trashUnitId ?? null };
    },
    async countAlbums(ownerId) {
      const [row] = await tx
        .select({ count: count() })
        .from(albums)
        .where(eq(albums.ownerId, ownerId));
      return row?.count ?? 0;
    },
    async entriesOfAlbum(albumId) {
      const rows = await tx
        .select(membershipColumns)
        .from(memberships)
        .where(eq(memberships.albumId, albumId))
        .orderBy(asc(memberships.listId));
      return rows.map(membershipOf);
    },
    async trashAlbum(unit, albumId) {
      await tx.insert(trashUnits).values(unit);
      await tx
        .update(albums)
        .set({ trashedAt: unit.deletedAt, trashUnitId: unit.id })
        .where(eq(albums.id, albumId));
    },
    async albumUnit(albumId) {
      const [row] = await tx
        .select({ unitId: albums.trashUnitId })
        .from(albums)
        .where(eq(albums.id, albumId));
      return row?.unitId ?? undefined;
    },
    async unitsReferencingAlbum(albumId) {
      const rows = await tx
        .selectDistinct({ unitId: containers.trashUnitId })
        .from(memberships)
        .innerJoin(containers, eq(containers.id, memberships.listId))
        .where(and(eq(memberships.albumId, albumId), isNotNull(containers.trashUnitId)));
      return rows.flatMap((row) => (row.unitId ? [row.unitId] : []));
    },
    async addTombstone(unitId, tombstone) {
      await tx
        .update(trashUnits)
        // The array goes as one JSON parameter: since Drizzle 1.0 rc.5, a string cast to jsonb arrives as a JSON
        // string, so `JSON.stringify` here would append a string instead of the tombstone (TON-203).
        .set({ tombstones: sql`${trashUnits.tombstones} || ${sql.param([tombstone])}::jsonb` })
        .where(eq(trashUnits.id, unitId));
    },
    async purgeContainers(unitId, ids) {
      // Albums stay where else they are (FR-01.17).
      await purgeRows(tx, { unitId, containerIds: ids, albumIds: [] });
      await recordInLedger(tx, {
        type: "trash.purged",
        unitId,
        containerIds: [...ids],
        albumIds: [],
      });
    },
    async purgeAlbum(unitId, albumId) {
      const links = await tx
        .select({ service: albumServiceLinks.service })
        .from(albumServiceLinks)
        .where(eq(albumServiceLinks.albumId, albumId));
      const values = await tx
        .select({ fieldId: albumFieldValues.fieldId })
        .from(albumFieldValues)
        .where(eq(albumFieldValues.albumId, albumId));
      await purgeRows(tx, { unitId, containerIds: [], albumIds: [albumId] });
      await recordInLedger(tx, {
        type: "trash.purged",
        unitId,
        containerIds: [],
        albumIds: [albumId],
      });
      return {
        services: links.map((link) => link.service),
        fieldIds: values.map((value) => value.fieldId),
      };
    },
    async recoverAlbum(unitId, albumId) {
      await tx
        .update(albums)
        .set({ trashedAt: null, trashUnitId: null })
        .where(and(eq(albums.id, albumId), eq(albums.trashUnitId, unitId)));
      await tx.delete(trashUnits).where(eq(trashUnits.id, unitId));
    },
    findLinkedAlbum: (ownerId, service, entityId, activeOnly) =>
      findLinkedAlbum(tx, ownerId, service, entityId, { activeOnly }),
    findServiceLink: (albumId, service) => findServiceLinkIn(tx, albumId, service),
    async insertServiceLink(albumId, ownerId, link) {
      await tx.insert(albumServiceLinks).values({ albumId, ownerId, ...link });
    },
    async saveServiceLink(albumId, ownerId, link) {
      await tx
        .insert(albumServiceLinks)
        .values({ albumId, ownerId, ...link })
        .onConflictDoUpdate({
          target: [albumServiceLinks.albumId, albumServiceLinks.service],
          set: { url: link.url, entityId: link.entityId, updatedAt: sql`now()` },
        });
    },
    async deleteServiceLink(albumId, service) {
      await tx
        .delete(albumServiceLinks)
        .where(and(eq(albumServiceLinks.albumId, albumId), eq(albumServiceLinks.service, service)));
    },
    async findTrashUnit(id) {
      const [unit] = await tx
        .select(storedUnitColumns)
        .from(trashUnits)
        .where(eq(trashUnits.id, id));
      return unit;
    },
    async unitIdSpent(id) {
      const [spent] = await tx
        .select({ id: spentUnitIds.id })
        .from(spentUnitIds)
        .where(eq(spentUnitIds.id, id));
      return spent !== undefined;
    },
    async spendUnitId(id, ownerId) {
      await tx.insert(spentUnitIds).values({ id, ownerId }).onConflictDoNothing();
    },
    async unitContainers(unitId) {
      return tx
        .select(containerColumns)
        .from(containers)
        .where(eq(containers.trashUnitId, unitId))
        .orderBy(asc(containers.id));
    },
    async trashContainers(unit, ids) {
      await tx.insert(trashUnits).values(unit);
      if (ids.length === 0) return;
      await tx
        .update(containers)
        .set({ trashedAt: unit.deletedAt, trashUnitId: unit.id })
        .where(inArray(containers.id, ids));
    },
    async recoverContainers(unitId, ids) {
      if (ids.length > 0) {
        await tx
          .update(containers)
          .set({ trashedAt: null, trashUnitId: null })
          .where(and(inArray(containers.id, ids), eq(containers.trashUnitId, unitId)));
      }
      await tx.delete(trashUnits).where(eq(trashUnits.id, unitId));
    },
  } satisfies Partial<CollectionStore>;
}
