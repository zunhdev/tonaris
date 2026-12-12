// Capture (FR-02.1–FR-02.3, FR-02.9, FR-02.10, FR-14.4, TS-44): saving the album a pasted link names. The API
// identifies the link and asks MusicBrainz outside the owner's write lock, and hands this command what it found.
// The command then matches and saves under the lock, against the collection as it is at that moment:
// - the same link, the same release group, or one MusicBrainz merged into it is the same album, in Trash or not.
//   An active album wins over a trashed one (FR-14.3); similarity alone never makes two albums one;
// - a trashed match is reactivated with only the requested list (FR-14.4, TS-13);
// - otherwise a new album is created, from MusicBrainz's values or the person's details. One missing its year asks
//   for the details instead (FR-02.6).
// Gaps are filled (TS-42), the link is saved unless the album has another for its service (FR-06.4), and the album
// joins the list asked for, at most once (FR-01.7).

import {
  albumFields,
  albumFieldsSchema,
  albumCapacityProblem,
  albumOf,
  albumProblem,
  hasAlbumSlot,
  type AlbumFields,
} from "./albums";
import { actingOwner, isFailure } from "./command-kit";
import type { ChangeInput, CommandContext, CommandResult } from "./commands";
import {
  blankAlbum,
  enrichableFields,
  planEnrichment,
  planGaps,
  type AlbumFacts,
  type EnrichableAlbum,
  type EnrichableFields,
  type EnrichmentPlan,
  type ProvenanceEntry,
  type ProvenanceSource,
  type SourcedValues,
} from "./enrichment";
import { maxLinkLength, maxMemberships } from "./limits";
import { streamingServices, type StreamingService } from "./links";
import {
  addMembership,
  albumSeenBy,
  changeableList,
  membershipKey,
  membershipLimitProblem,
} from "./memberships";
import { failure, type Failure, type Outcome } from "./outcomes";
import { forgetPlace, placeAtTop } from "./positions";
import { actingUserId } from "./principals";
import { serviceLinkKey } from "./service-links";
import { z } from "./zod";

/** `album.capture`'s arguments. A capture needing input is resubmitted with the person's choice (TS-26). */
export const captureArgsSchema = z.object({
  albumId: z.uuid({ version: "v7" }).meta({
    description: "The ID a new album gets (TS-10). A reused album keeps its own.",
  }),
  // ASCII: a link, bounded as URLs are, not a person's text (DRIFT-103).
  link: z.string().min(1).max(maxLinkLength).meta({ description: "The link as pasted (FR-02.1)." }),
  listId: z.uuid().nullable().meta({
    description: "The list to put the album in, or null for none: Unsorted (FR-02.2).",
  }),
  releaseGroupId: z.uuid().optional().meta({
    description: "The person's choice among a `match` answer's candidates (TS-26).",
  }),
  details: albumFieldsSchema.optional().meta({
    description: "The album's details from the person, after a `details` answer (FR-02.4).",
  }),
});
export type CaptureArgs = z.infer<typeof captureArgsSchema>;

/** Whether the captured album is new, the owner's already, or theirs brought back from Trash. */
export const captureMatches = ["created", "reused", "restored"] as const;

/** `album.capture`'s `result` in a `confirmed` outcome: what DS-48's toasts report. */
export const captureResultSchema = z
  .object({
    albumId: z.uuid(),
    match: z.enum(captureMatches),
    alreadyInList: z.boolean().meta({
      description: "The album was already in the list: its entry was kept unchanged (FR-01.7).",
    }),
    keptLink: z
      .object({ service: z.enum(streamingServices), kept: z.string(), pasted: z.string() })
      .nullable()
      .meta({
        description:
          "The album's link for the pasted link's service, kept instead of the pasted one (FR-06.4).",
      }),
  })
  .meta({ description: "What `album.capture` reports (FR-02.9, FR-14.4, FR-06.4)." });
export type CaptureResult = z.infer<typeof captureResultSchema>;

/** A link as an album keeps it (TS-11): its canonical URL, and `linkEntityId()`. */
export type CapturedLink = { service: StreamingService; url: string; entityId: string };

/** Values to prefill manual entry with, and where they came from (FR-02.4, TS-41). */
export type CapturePrefill = {
  source: Extract<ProvenanceSource, "musicbrainz" | "itunes-lookup">;
  values: Partial<AlbumFields>;
};

export type FoundFacts = Extract<AlbumFacts, { status: "found" }>;

/** What the API found before the lock: the album a link names, or what the person entered for it. */
export type CaptureSource = { link: CapturedLink } &
  /** TS-41 step 1: an album of the owner's has the link. */
  (
    | { kind: "linked"; albumId: string }
    /** A MusicBrainz album, with saved albums whose release group MusicBrainz merged into it (TS-44). */
    | {
        kind: "identified";
        facts: FoundFacts;
        merged: { albumId: string; facts: FoundFacts }[];
        details?: AlbumFields;
        /** The details are an agent's own, which step 4's rule matched (TON-111), not a form MusicBrainz prefilled. */
        matched?: true;
      }
    /** No MusicBrainz album: the person's details, and what manual entry was prefilled with. */
    | { kind: "entered"; details: AlbumFields; prefill?: CapturePrefill }
  );

/** An album as capture sees it: its values and identity, its owner, and whether it is in Trash. */
export type CaptureTarget = EnrichableAlbum & { id: string; ownerId: string; trashed: boolean };

/** Where a new album's values came from, for its provenance (TS-15), and its release group. */
export type AlbumOrigin = {
  releaseGroupId: string | null;
  provenance: ProvenanceEntry[];
};

/** Why a captured album asks for its details (DS-48). */
export const missingYearReason =
  "MusicBrainz doesn't know when this album first came out. Enter its year; the link is kept.";

const { artworkUrl: _artwork, releaseGroupId: _releaseGroup, ...blankFields } = blankAlbum;

/** The capture's changes, and what its toasts report; `album.import`'s too. */
export const captured = (changes: ChangeInput[], result: CaptureResult): CommandResult => ({
  status: "applied",
  changes,
  result,
});

/**
 * Each of the person's values with its source (TS-15, TS-41): the offering source's when they left it as offered,
 * else theirs.
 */
export function detailsProvenance(
  details: AlbumFields,
  offered: SourcedValues | CapturePrefill | undefined,
  now: Date,
): ProvenanceEntry[] {
  return albumFields.flatMap((field): ProvenanceEntry[] => {
    const value = details[field];
    if (value === null) return [];
    if (offered && "source" in offered) {
      return offered.values[field] === value
        ? [{ field, source: offered.source, sourceRef: null, retrievedAt: now }]
        : [{ field, source: "user", sourceRef: null, retrievedAt: null }];
    }
    const found = offered?.[field];
    return found?.value === value
      ? [{ field, source: found.source, sourceRef: found.ref, retrievedAt: now }]
      : [{ field, source: "user", sourceRef: null, retrievedAt: null }];
  });
}

/**
 * A candidate of a capture's `match` answer (TS-26): a MusicBrainz album, and the owner's album already saved as it,
 * if the person sees one. The contract carries candidates as `unknown[]`; producers and readers share these shapes,
 * so a renamed field can't drop choices silently (DRIFT-082).
 */
export const captureMatchCandidateSchema = z.object({
  releaseGroupId: z.string(),
  title: z.string(),
  albumId: z.string().nullable(),
});
export type CaptureMatchCandidate = z.infer<typeof captureMatchCandidateSchema>;

/** The candidate of a capture's `details` answer: the link, why details are needed, and what entry is prefilled with. */
export const captureDetailsCandidateSchema = z.object({
  service: z.enum(streamingServices),
  url: z.string(),
  reason: z.string(),
  prefill: z.object({ source: z.string(), values: albumFieldsSchema.partial() }).optional(),
});
export type CaptureDetailsCandidate = z.infer<typeof captureDetailsCandidateSchema>;

/** The answer asking for the album's details, prefilled, with the link kept (FR-02.4, FR-02.6). */
function askForDetails(
  link: CapturedLink,
  prefill: CapturePrefill,
): Extract<Outcome, { status: "needs_input" }> {
  return {
    status: "needs_input",
    need: "details",
    candidates: [
      {
        service: link.service,
        url: link.url,
        reason: missingYearReason,
        prefill,
      } satisfies CaptureDetailsCandidate,
    ],
  };
}

/**
 * The owner's album the source names, with the facts to enrich it from: the linked album; else one saved as the
 * release group, active first; else a merge match, active first, still saved as it was when MusicBrainz was asked.
 * For an editor, `activeOnly`: the owner's Trash is the owner's to restore from, so an album there isn't matched, and
 * the capture saves a new one (FR-07.20). `album.import` matches its linked album the same way.
 */
export async function matchOf(
  ownerId: string,
  source: CaptureSource,
  { store }: CommandContext,
  activeOnly: boolean,
): Promise<{ target: CaptureTarget; facts?: FoundFacts } | undefined> {
  if (source.kind === "entered") return undefined;
  const usable = (target: CaptureTarget | undefined): target is CaptureTarget =>
    target?.ownerId === ownerId && !(activeOnly && target.trashed);
  if (source.kind === "linked") {
    const target = await store.findCaptureTarget(source.albumId);
    if (!usable(target)) return undefined;
    // A link only an album in Trash has, while an active album of its release group exists: that one, as recovering
    // the other would make two active records of one album (FR-14.3, DRIFT-063).
    if (target.trashed && target.releaseGroupId) {
      const releaseGroup = await store.albumsOfReleaseGroup(ownerId, target.releaseGroupId);
      const active = releaseGroup.find((each) => usable(each) && !each.trashed);
      if (active) return { target: active };
    }
    return { target };
  }
  const { facts } = source;
  const saved = (await store.albumsOfReleaseGroup(ownerId, facts.releaseGroupId)).find(usable);
  if (saved) return { target: saved, facts };
  const merged = (
    await Promise.all(
      source.merged.map(async (match) => ({
        target: await store.findCaptureTarget(match.albumId),
        facts: match.facts,
      })),
    )
  ).flatMap(({ target, facts: own }) =>
    usable(target) && target.releaseGroupId === own.askedId ? [{ target, facts: own }] : [],
  );
  return merged.find((match) => !match.target.trashed) ?? merged[0];
}

/** The change that tells clients an album has `link` (TON-46). */
export const linkInsert = (albumId: string, link: CapturedLink): ChangeInput => ({
  entity: "link",
  id: serviceLinkKey(albumId, link.service),
  op: "insert",
  data: { albumId, service: link.service, url: link.url },
});

/** Saves the link unless the album has another for its service, which is kept and reported (FR-06.4). */
async function keepLink(
  albumId: string,
  ownerId: string,
  link: CapturedLink,
  { store }: CommandContext,
): Promise<{ keptLink: CaptureResult["keptLink"]; changes: ChangeInput[] }> {
  const saved = await store.findServiceLink(albumId, link.service);
  if (!saved) {
    await store.insertServiceLink(albumId, ownerId, link);
    return { keptLink: null, changes: [linkInsert(albumId, link)] };
  }
  return {
    keptLink:
      saved.entityId === link.entityId
        ? null
        : { service: link.service, kept: saved.url, pasted: link.url },
    changes: [],
  };
}

/** Puts the album in the list asked for, or, with none, at the top of Unsorted when it enters it (DS-51). */
export async function place(
  albumId: string,
  ownerId: string,
  listId: string | null,
  enteringUnsorted: boolean,
  context: CommandContext,
): Promise<{ changes: ChangeInput[]; alreadyInList: boolean }> {
  if (listId !== null) {
    // The destination and the entry limit were checked before anything was written.
    const added = await addMembership({ listId, albumId }, context, { anyAlbum: true });
    if (added.status !== "applied") throw new Error(`The checked entry failed: ${added.status}`);
    const { result } = added;
    const alreadyInList =
      typeof result === "object" && result !== null && "alreadyInList" in result
        ? result.alreadyInList === true
        : false;
    return { changes: added.changes, alreadyInList };
  }
  const { store } = context;
  const arranged = (await store.firstKey(ownerId, "unsorted")) !== undefined;
  return {
    changes:
      enteringUnsorted && arranged ? [await placeAtTop(store, ownerId, "unsorted", albumId)] : [],
    alreadyInList: false,
  };
}

/** The refusal when a new entry would pass the account's limit (TS-18), checked before anything is written. */
export async function entryLimit(
  listId: string | null,
  ownerId: string,
  albumId: string | undefined,
  { store }: CommandContext,
): Promise<CommandResult | undefined> {
  if (listId === null) return undefined;
  if (albumId !== undefined && (await store.findMembership(listId, albumId))) return undefined;
  if ((await store.countMemberships(ownerId)) < maxMemberships) return undefined;
  return membershipLimitProblem();
}

/** Whether the plan fills a value clients hold: the artwork too (TON-48). */
const fillsClientValues = (plan: EnrichmentPlan) =>
  enrichableFields.some((field) => plan.values[field] !== undefined);

/**
 * Saves the capture as the owner's album `target`, brought back from Trash if it was there (FR-14.4). `unseen` is an
 * editor's capture of an album they didn't see: it reads as a new one, so nothing of the owner's other lists or Trash
 * shows (FR-07.21). Its gaps are filled from MusicBrainz's `facts`, or, for `album.import`, from the person's own
 * values in `fill` (FR-02.13).
 */
export async function reuse(
  listId: string | null,
  ownerId: string,
  link: CapturedLink,
  { target, facts }: { target: CaptureTarget; facts?: FoundFacts },
  context: CommandContext,
  unseen = false,
  fill?: EnrichableFields,
): Promise<CommandResult> {
  const { store } = context;
  const changes: ChangeInput[] = [];
  const restored = target.trashed;
  if (restored) {
    const { left, unitId } = await store.reactivateAlbum(target.id);
    // It leaves Trash: its unit goes (TS-13), and clients get the album back below.
    if (unitId) changes.push({ entity: "trashUnit", id: unitId, op: "delete", data: null });
    const places = await Promise.all(
      left.map((leftList) => forgetPlace(store, ownerId, leftList, target.id)),
    );
    changes.push(
      ...left.map((leftList): ChangeInput => ({
        entity: "membership",
        id: membershipKey(leftList, target.id),
        op: "delete",
        data: null,
      })),
      ...places.flat(),
    );
  }
  let filled: Partial<AlbumFields & { artworkUrl: string | null }> = {};
  const plan = facts
    ? planEnrichment(target, facts, context.now)
    : fill
      ? planGaps(target, fill)
      : undefined;
  if (plan) {
    if (Object.keys(plan.values).length > 0 || plan.releaseGroupId !== undefined) {
      await store.fillAlbum(target.id, plan);
    }
    filled = plan.values;
    if (fillsClientValues(plan) && !restored) {
      changes.push({
        entity: "album",
        id: target.id,
        op: "update",
        data: albumOf({
          ...target,
          ...plan.values,
          artworkUrl: plan.values.artworkUrl ?? target.artworkUrl,
        }),
      });
    }
  }
  // Clients hold active albums only: a restored one comes back whole (TON-57).
  if (restored) {
    changes.push({
      entity: "album",
      id: target.id,
      op: "insert",
      data: albumOf({
        ...target,
        ...filled,
        artworkUrl: filled.artworkUrl === undefined ? target.artworkUrl : filled.artworkUrl,
      }),
    });
  }
  const { keptLink, changes: linked } = await keepLink(target.id, ownerId, link, context);
  const placed = await place(target.id, ownerId, listId, restored, context);
  return captured([...changes, ...linked, ...placed.changes], {
    albumId: target.id,
    match: unseen ? "created" : restored ? "restored" : "reused",
    alreadyInList: placed.alreadyInList,
    keptLink,
  });
}

async function create(
  args: CaptureArgs,
  ownerId: string,
  source: Extract<CaptureSource, { kind: "identified" | "entered" }>,
  context: CommandContext,
): Promise<CommandResult> {
  const { store } = context;
  const now = context.now ?? new Date();
  if (await store.findAlbum(args.albumId)) {
    return failure("validation_failed", "This album ID is already in use.", [
      { path: "args.albumId", message: "Already in use" },
    ]);
  }

  let values: AlbumFields;
  let origin: AlbumOrigin;
  // The Cover Art Archive's artwork, whatever the person entered (TON-48).
  let artworkUrl: string | null = null;
  if (source.kind === "identified") {
    const plan = planEnrichment(blankAlbum, source.facts, now);
    const { artworkUrl: front = null, ...planned } = plan.values;
    const artwork = plan.provenance.filter((entry) => entry.field === "artworkUrl");
    artworkUrl = front;
    if (source.details && source.matched) {
      // The agent's values are kept, and MusicBrainz fills only those they leave unknown (FR-03.3).
      const gaps = planEnrichment({ ...blankAlbum, ...source.details }, source.facts, now);
      const { artworkUrl: _, ...filled } = gaps.values;
      values = { ...source.details, ...filled };
      origin = {
        releaseGroupId: source.facts.releaseGroupId,
        provenance: [...detailsProvenance(source.details, undefined, now), ...gaps.provenance],
      };
    } else if (source.details) {
      values = source.details;
      origin = {
        releaseGroupId: source.facts.releaseGroupId,
        provenance: [...detailsProvenance(values, source.facts.values, now), ...artwork],
      };
    } else {
      values = { ...blankFields, ...planned };
      if (albumProblem(values)) {
        return askForDetails(source.link, { source: "musicbrainz", values: planned });
      }
      origin = { releaseGroupId: source.facts.releaseGroupId, provenance: plan.provenance };
    }
  } else {
    values = source.details;
    origin = {
      releaseGroupId: null,
      provenance: detailsProvenance(values, source.prefill, now),
    };
  }
  const problem = albumProblem(values);
  if (problem) return problem;
  // A new record needs a slot; reusing or restoring one never does (FR-15.2).
  if (!(await hasAlbumSlot(store, ownerId))) return albumCapacityProblem();

  const album = albumOf({ ...values, id: args.albumId, artworkUrl });
  await store.insertAlbum({ ...album, ownerId }, origin);
  await store.insertServiceLink(args.albumId, ownerId, source.link);
  const placed = await place(args.albumId, ownerId, args.listId, true, context);
  return captured(
    [
      { entity: "album", id: args.albumId, op: "insert", data: album },
      linkInsert(args.albumId, source.link),
      ...placed.changes,
    ],
    {
      albumId: args.albumId,
      match: "created",
      alreadyInList: false,
      keptLink: null,
    },
  );
}

/**
 * Whose collection a capture into `listId` saves to, or why it can't save: the person's own, or, for a list someone
 * shared with them to edit, its owner's (FR-07.19). A list in Trash, one they can only view and one they don't know
 * of refuse. The API asks before it looks the link up, so a refusal costs no MusicBrainz request (DRIFT-019), and the
 * command asks again under the lock.
 */
export async function captureOwner(
  listId: string | null,
  context: CommandContext,
): Promise<string | Failure> {
  if (listId === null) return actingOwner(context, "collection", "You can't add albums here.");
  const list = await changeableList(listId, context);
  return isFailure(list) ? list : list.ownerId;
}

/**
 * `album.capture` (FR-02.1, FR-02.9, FR-14.4): saves the album `source` names, as the API prepared it from the link.
 * Everything that can refuse is checked before anything is written, so a refusal changes nothing (X-05).
 */
export async function captureAlbum(
  args: CaptureArgs,
  source: CaptureSource | undefined,
  context: CommandContext,
): Promise<CommandResult> {
  if (!source) {
    return failure(
      "provider_unavailable",
      "Tonaris can't look links up right now. Try again, or enter the details manually.",
    );
  }
  const ownerId = await captureOwner(args.listId, context);
  if (isFailure(ownerId)) return ownerId;

  const userId = actingUserId(context.principal);
  const editor = userId !== undefined && userId !== ownerId;
  const match = await matchOf(ownerId, source, context, editor);
  const refusal = await entryLimit(args.listId, ownerId, match?.target.id, context);
  if (match) {
    if (refusal) return refusal;
    // An editor learns nothing of the owner's albums they don't see: reusing one of those reads as adding it (FR-07.21).
    const unseen = editor && !(await albumSeenBy(context.store, userId, match.target.id));
    return reuse(args.listId, ownerId, source.link, match, context, unseen);
  }
  if (source.kind === "linked") {
    return failure("not_found", "The album with this link is gone. Try adding it again.");
  }
  return refusal ?? create(args, ownerId, source, context);
}
