// Public entry point of @tonaris/db: schema, connections and migrations (TS-11, TS-17).

export {
  activeSessionIds,
  agreedToTerms,
  agreeToTerms,
  findCreator,
  findUserByEmail,
  insertCreator,
  type UserRow,
} from "./accounts";
export {
  beginAccountDeletion,
  deleteAccountData,
  findAccountDeletion,
  finishAccountDeletion,
  pruneAccountDeletions,
  retryAccountDeletion,
  type AccountDeletionRow,
} from "./account-deletion";
export {
  cancelEmailRecovery,
  confirmEmailRecovery,
  issueEmailRecovery,
  listMembers,
  type EmailRecoveryConfirmation,
  type MemberRow,
} from "./email-recoveries";
export {
  cancelEmailChange,
  findEmailChange,
  renewEmailChangeCode,
  startEmailChange,
  submitEmailChangeCode,
  type EmailChangeRow,
  type EmailChangeSubmission,
} from "./email-changes";
export {
  admissionsPaused,
  admitAccount,
  createAdmissionInvitation,
  expireAdmissionInvitations,
  findAdmissionInvitation,
  findAdmissionInvitationById,
  listAdmissionInvitations,
  recordAdmissionEmail,
  revokeAdmissionInvitation,
  rotateAdmissionToken,
  setAdmissionsPaused,
  type Admission,
  type AdmissionInvitationRow,
  type AdmissionIssue,
} from "./admission";
export {
  createApproval,
  decideApproval,
  findApproval,
  pendingApprovals,
  useApproval,
  type ApprovalRow,
  type ApprovalUse,
} from "./approvals";
export {
  albumsSeenBy,
  captureOwnerOf,
  capturesSince,
  mergeCandidates,
  savedAlbumsOf,
} from "./capture";
export { closeDatabase, createDatabase, type Database, type Transaction } from "./client";
export {
  fieldDeletionIn,
  optionRemovalsIn,
  readFieldDeletion,
  readFieldUsage,
  readOptionRemoval,
} from "./field-options";
export { exportSource } from "./export";
export {
  disableFirstPartyClient,
  saveFirstPartyClient,
  type FirstPartyClient,
} from "./first-party-clients";
export { ledgerStore, type LedgerStore } from "./ledger";
export { listPasskeys, removePasskey, renamePasskey, type PasskeyRow } from "./passkeys";
export type { ReplayReport } from "./ledger-replay";
export { reconcileRestored, type ReconcileReport } from "./reconcile";
export { operationsStatus, type OperationsStatus } from "./operations";
export { lockAccount, lockCollections, purgeExpiredTrash } from "./sync";
export { databaseUrl, redact } from "./config";
export {
  collectionOverview,
  findConnection,
  listConnections,
  recordConnectionUse,
  revokeConnection,
  deletionTargets,
  savedAlbumOfReleaseGroup,
  activeListName,
  sharedDeletionTargets,
  sharedMatchTarget,
  type CollectionOverview,
  type ConnectionRow,
} from "./mcp";
export {
  albumDetail,
  albumSources,
  collectionTree,
  collectionUsage,
  containerPage,
  fieldsWithUsage,
  trashContents,
  unsortedPage,
  type AlbumDetail,
  type AlbumFieldValue,
  type AlbumSources,
  type CollectionUsage,
  type ContainerInfo,
  type ContainerPage,
  type FieldWithUsage,
  type Page,
  type SharedOwner,
  type SourcedAlbum,
  type TreeEntry,
} from "./mcp-reads";
export {
  albumBase,
  claimOperation,
  containerBase,
  fieldBase,
  fieldValueBase,
  findOperation,
  linkBase,
  viewPrefsBase,
  viewSequence,
  type OperationClaim,
} from "./mcp-writes";
export {
  buryJob,
  claimJob,
  enqueueJob,
  finishJob,
  pruneDeadJobs,
  retryJob,
  type JobRow,
} from "./jobs";
export { runExclusively } from "./locks";
export { migrateDatabase } from "./migrations";
export { providerCacheStore, pruneProviderCache } from "./provider-cache";
export {
  invitationState,
  invitationToDeliver,
  pendingInvitations,
  recordInvitationEmail,
} from "./invitations";
export { favoritesOf, people, personShares } from "./people";
export { searchCollection } from "./search";
export { copyApprovalScope, previewShareCopy, readCopyApprovalScope } from "./share-copy";
export { previewSharing, type ImpactQuery } from "./sharing-impact";
export {
  findShareLink,
  linkReferenceState,
  sharedOwner,
  ownSharing,
  shareSettings,
  sharedSnapshot,
  sharedWithMe,
  type ShareSettingsRow,
} from "./sharing";
export { findLinkedAlbum } from "./service-links";
export * from "./schema";
export {
  bootstrapSnapshot,
  claimMutation,
  executeBatch,
  executeMutation,
  findMutationResult,
  finishMutation,
  headSeq,
  mutationRunning,
  releaseClaim,
  pruneSyncHistory,
  readBootstrap,
  readChanges,
  type BootstrapListPart,
  type BootstrapPage,
  type Claim,
  type ExecutedMutation,
} from "./sync";

// TON-147: the API's helpers.
export { findMember } from "./email-recoveries";
