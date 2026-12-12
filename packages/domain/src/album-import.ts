// Import (FR-02.13, TS-137): saving an album from the person's own values, such as an album-covers listing, with its
// link, without asking any metadata source. The API reads the link locally before the lock and hands this command
// what it read. Under the lock the command then:
// - checks the values as any album's (FR-02.6, FR-03.4), before anything else;
// - reuses the owner's album with the same link, in Trash or not, by capture's rules (FR-02.9, FR-14.4): it joins the
//   list, comes back from Trash, keeps its values and gets only those it is missing (TS-42);
// - otherwise creates the album, with the values as the person's (TS-15), the artwork and the link.
// Similarity never makes two albums one, and nothing is identified: an imported album has no release group.

import {
  albumCapacityProblem,
  albumFieldsSchema,
  albumOf,
  albumProblem,
  artworkUrlSchema,
  hasAlbumSlot,
} from "./albums";
import {
  captured,
  captureOwner,
  detailsProvenance,
  entryLimit,
  linkInsert,
  matchOf,
  place,
  reuse,
  type CapturedLink,
} from "./capture";
import { isFailure } from "./command-kit";
import type { CommandContext, CommandResult } from "./commands";
import type { ProvenanceEntry } from "./enrichment";
import { maxLinkLength } from "./limits";
import { albumSeenBy } from "./memberships";
import { failure } from "./outcomes";
import { actingUserId } from "./principals";
import { z } from "./zod";

/** `album.import`'s arguments: one album, with the person's values for it (FR-02.13). */
export const albumImportArgsSchema = z
  .object({
    albumId: z.uuid({ version: "v7" }).meta({
      description: "The ID a new album gets (TS-10). A reused album keeps its own.",
    }),
    // ASCII: a link, bounded as URLs are, not a person's text (DRIFT-103).
    link: z.string().min(1).max(maxLinkLength).meta({
      description:
        "The album's link on a streaming service, as a full album link: never a short link (TS-40).",
    }),
    listId: z.uuid().nullable().meta({
      description: "The list to put the album in, or null for none: Unsorted (FR-02.2).",
    }),
    details: albumFieldsSchema.meta({
      description:
        "The album's values, saved as the person's own (TS-15). They fill only a reused album's gaps.",
    }),
    artworkUrl: artworkUrlSchema,
  })
  .meta({
    description: "An album to import with its link and values, without a lookup (FR-02.13).",
  });
export type AlbumImportArgs = z.infer<typeof albumImportArgsSchema>;

/** Why an import's link isn't one it takes: a short link, or a link to a track or a playlist (TS-40). */
export const importLinkRefusals = {
  short: "Import takes an album's full link, not a short link.",
  notAlbum: "Import takes album links, not track or playlist links.",
} as const;

/** The artwork's provenance: the person's, as their other values (TS-15). */
const artworkProvenance = (artworkUrl: string | null): ProvenanceEntry[] =>
  artworkUrl === null
    ? []
    : [{ field: "artworkUrl", source: "user", sourceRef: null, retrievedAt: null }];

async function create(
  args: AlbumImportArgs,
  ownerId: string,
  link: CapturedLink,
  context: CommandContext,
): Promise<CommandResult> {
  const { store } = context;
  if (await store.findAlbum(args.albumId)) {
    return failure("validation_failed", "This album ID is already in use.", [
      { path: "args.albumId", message: "Already in use" },
    ]);
  }
  // A new record needs a slot; reusing or restoring one never does (FR-15.2).
  if (!(await hasAlbumSlot(store, ownerId))) return albumCapacityProblem();
  const album = albumOf({ ...args.details, id: args.albumId, artworkUrl: args.artworkUrl });
  await store.insertAlbum(
    { ...album, ownerId },
    {
      releaseGroupId: null,
      provenance: [
        ...detailsProvenance(args.details, undefined, context.now ?? new Date()),
        ...artworkProvenance(args.artworkUrl),
      ],
    },
  );
  await store.insertServiceLink(args.albumId, ownerId, link);
  const placed = await place(args.albumId, ownerId, args.listId, true, context);
  return captured(
    [
      { entity: "album", id: args.albumId, op: "insert", data: album },
      linkInsert(args.albumId, link),
      ...placed.changes,
    ],
    { albumId: args.albumId, match: "created", alreadyInList: false, keptLink: null },
  );
}

/**
 * `album.import` (FR-02.13): saves one album from the person's values, reusing the owner's album with the same link.
 * `context.link` is the link as the API read it. Everything that can refuse is checked before anything is written,
 * so a refusal changes nothing (X-05).
 */
export async function importAlbum(
  args: AlbumImportArgs,
  context: CommandContext,
): Promise<CommandResult> {
  const prepared = context.link;
  if (!prepared) return failure("unsupported_link", "Tonaris couldn't read this link.");
  if (prepared.status === "failed") return prepared.failure;
  const { link } = prepared;
  // The values are checked as any album's, even when they only fill a reused album's gaps (FR-02.6, FR-03.4).
  const problem = albumProblem({ ...args.details, artworkUrl: args.artworkUrl });
  if (problem) return problem;

  const ownerId = await captureOwner(args.listId, context);
  if (isFailure(ownerId)) return ownerId;
  const userId = actingUserId(context.principal);
  const editor = userId !== undefined && userId !== ownerId;
  const { store } = context;
  // An editor never finds the owner's Trash, which is the owner's to restore from (FR-07.20).
  const linkedId = await store.findLinkedAlbum(ownerId, link.service, link.entityId, editor);
  const match = linkedId
    ? await matchOf(ownerId, { kind: "linked", link, albumId: linkedId }, context, editor)
    : undefined;
  const refusal = await entryLimit(args.listId, ownerId, match?.target.id, context);
  if (refusal) return refusal;
  if (!match) return create(args, ownerId, link, context);
  // An editor learns nothing of the owner's albums they don't see: reusing one of those reads as adding it (FR-07.21).
  const unseen = editor && !(await albumSeenBy(store, userId, match.target.id));
  return reuse(args.listId, ownerId, link, match, context, unseen, {
    ...args.details,
    artworkUrl: args.artworkUrl,
  });
}
