// The accounts the e2e API creates (apps/api/src/e2e-server.ts): the creator first, then one per sign-in test,
// so tests can run in parallel without sharing an inbox or a session. Mailpit searches by substring, so no
// address may end with another (`link@…` would also find `used-link@…`).

export const apiUrl = "http://localhost:3101";

/** The feedback board the web app is configured with (FR-11.15): the test stands it in (feedback.e2e.ts). */
export const feedbackBoard = {
  url: "https://feedback.e2e.tonaris.test",
  provider: "_e2eboard01",
  callbackUrl: "https://login.fider.test/oauth/_e2eboard01/callback",
};

const at = (name: string) => `${name}@e2e.tonaris.test`;

export const accounts = {
  creator: at("creator"),
  code: at("typed"),
  session: at("session"),
  link: at("link"),
  device: at("device"),
  usedLink: at("spent"),
  wrongCode: at("wrong"),
  resend: at("resend"),
  signOut: at("sign-out"),
  unsafe: at("unsafe"),
  mcp: at("mcp-client"),
  mcpCancel: at("mcp-cancel"),
  mcpDefault: at("mcp-default"),
  approver: at("approver"),
  stranger: at("stranger"),
  // The sync client in the browser (sync-client.e2e.ts), one per test.
  syncReload: at("sync-reload"),
  syncQueued: at("sync-queued"),
  syncOffline: at("sync-offline"),
  syncTabs: at("sync-tabs"),
  syncHandover: at("sync-handover"),
  syncSuspended: at("sync-suspended"),
  syncSignOut: at("sync-leave"),
  syncStored: at("sync-stored"),
  // The save-state interface (save-states.e2e.ts), one per test.
  saveSlow: at("save-slow"),
  saveUnanswered: at("save-unanswered"),
  saveFailed: at("save-failed"),
  saveConflict: at("save-conflict"),
  saveOffline: at("save-offline"),
  // Batch reports (batch-report.e2e.ts), one per test.
  batchPartial: at("batch-partial"),
  batchRetryAll: at("batch-retry-all"),
  // The sidebar tree and the collection routes (collection-navigation.e2e.ts), one per test.
  navKeyboard: at("nav-keys"),
  navRoutes: at("nav-routes"),
  navNames: at("nav-names"),
  navOffline: at("nav-offline"),
  navFade: at("nav-fade"),
  navScrolled: at("nav-scrolled"),
  // The tree's guide lines and the account's avatar (collection-navigation.e2e.ts, TON-169).
  navGuides: at("nav-guides"),
  // The collection views (collection-views.e2e.ts), one per test.
  viewsList: at("views-list"),
  viewsFolder: at("views-folder"),
  viewsLarge: at("views-large"),
  viewsInspector: at("views-inspector"),
  // Cards' open album, hover, labels and covers (collection-views.e2e.ts, TON-167).
  viewsCards: at("views-cards"),
  // Folders as cards (collection-views.e2e.ts, TON-174).
  viewsFolderCards: at("views-folder-cards"),
  // Cards' long titles and artists, and rows of their own heights (collection-views.e2e.ts, TON-280).
  viewsLongNames: at("views-long-names"),
  // Two cards a row on small phones (collection-views.e2e.ts, TON-281).
  viewsPhoneCards: at("views-phone-cards"),
  // Folder cards' long names (collection-views.e2e.ts, TON-283).
  viewsFolderNames: at("views-folder-names"),
  // Sorting, grouping, View options and defaults (view-options.e2e.ts), one per test.
  orderViews: at("order-views"),
  syncViews: at("sync-views"),
  sortFolders: at("sort-folders"),
  seedLayout: at("seed-layout"),
  // Manual order and moves (manual-order.e2e.ts), one per test.
  arrangeKeys: at("arrange-keys"),
  arrangeDrag: at("arrange-drag"),
  // Dragging albums onto a list in the tree (manual-order.e2e.ts, TON-229).
  albumDrag: at("album-drag"),
  // The folder a drag lights is the one under the pointer (manual-order.e2e.ts, TON-302).
  dragTarget: at("drag-target"),
  // A drag near the sidebar's edge scrolls it by whole pixels (manual-order.e2e.ts, TON-303).
  dragEdge: at("drag-edge"),
  // Cards dragged among cards and onto the tree (manual-order.e2e.ts, TON-322).
  cardDrag: at("card-drag"),
  folderCardDrag: at("folder-card-drag"),
  cardOntoList: at("card-onto-list"),
  arrangePlaces: at("arrange-places"),
  arrangeMoves: at("arrange-moves"),
  arrangeSync: at("arrange-sync"),
  // Viewing and Editing modes (editing-modes.e2e.ts), one per test.
  modeSwitch: at("mode-switch"),
  modeIntent: at("mode-intent"),
  modeLeave: at("mode-leave"),
  modeCells: at("mode-cells"),
  // The album inspector and manual entry (album-inspector.e2e.ts), one per test.
  inspectorOpen: at("inspector-open"),
  inspectorEdit: at("inspector-edit"),
  inspectorLists: at("inspector-lists"),
  // "Add to a list" finding lists by typing (album-inspector.e2e.ts, TON-177).
  findList: at("find-list"),
  // The panel's cover wash and Properties (album-inspector.e2e.ts, TON-173).
  inspectorProperties: at("inspector-properties"),
  entryRequired: at("entry-required"),
  entryIntoList: at("entry-into-list"),
  albumPage: at("album-page"),
  // Service links (service-links.e2e.ts), one per test.
  linksInspector: at("links-inspector"),
  linksEntry: at("links-entry"),
  linksChosen: at("links-chosen"),
  // Capture (capture.e2e.ts), one per test.
  captureList: at("capture-list"),
  captureRoot: at("capture-root"),
  captureManual: at("capture-manual"),
  captureFailure: at("capture-failure"),
  captureChoice: at("capture-choice"),
  captureBatch: at("capture-batch"),
  captureKept: at("capture-kept"),
  captureField: at("capture-field"),
  // A paste with an album open (capture.e2e.ts, TON-160).
  capturePasted: at("capture-pasted"),
  // A very long list name in the capture dialog (capture.e2e.ts, TON-180).
  captureLongName: at("capture-long-name"),
  // The List field finding lists by typing (capture.e2e.ts, TON-181).
  captureListField: at("capture-list-field"),
  // A paste while offline (capture.e2e.ts, TON-318).
  captureOffline: at("capture-offline"),
  // An album list (capture.e2e.ts, TON-336).
  captureImport: at("capture-import"),
  // Opening a service (open-in.e2e.ts), one per test.
  openDesktop: at("open-desktop"),
  openKeys: at("open-keys"),
  openMobile: at("open-mobile"),
  openApp: at("open-app"),
  // A member from before the terms existed (terms.e2e.ts): the e2e API leaves `unagreed-` accounts unagreed.
  unagreed: at("unagreed-member"),
  openList: at("open-list"),
  // A card's links that don't fit, behind "+N" (open-in.e2e.ts, TON-280).
  openMore: at("open-more"),
  // The person's order of services, from Settings (open-in.e2e.ts, TON-282).
  openOrder: at("open-order"),
  // Artwork (artwork.e2e.ts), one per test.
  artworkShown: at("artwork-shown"),
  artworkAtOnce: at("artwork-at-once"),
  artworkEdited: at("artwork-edited"),
  artworkFound: at("artwork-found"),
  artworkFoundForm: at("artwork-found-form"),
  // The temporary identity (identity.e2e.ts).
  identity: at("identity"),
  // The sidebar's row menu (container-menu.e2e.ts), one per test.
  rowMenu: at("row-menu"),
  rowMenuKeys: at("row-menu-keys"),
  headerRename: at("header-rename"),
  rowMenuCreate: at("row-menu-create"),
  // Folder and list colors (container-menu.e2e.ts, TON-175).
  rowMenuColors: at("row-menu-colors"),
  // Folder and list icons (container-menu.e2e.ts, TON-306).
  rowMenuIcons: at("row-menu-icons"),
  // What the icon picker suggests and finds (container-menu.e2e.ts, TON-333).
  iconPicker: at("icon-picker"),
  // Closing a folder that holds the view (collection-navigation.e2e.ts).
  closeHolder: at("close-holder"),
  // The view's row scrolling into sight in a long tree (collection-navigation.e2e.ts, TON-300).
  navReveal: at("nav-reveal"),
  // Add album's key in its tooltips (capture.e2e.ts).
  addAlbumKey: at("add-album-key"),
  // The inspector's width (album-inspector.e2e.ts).
  inspectorResize: at("inspector-resize"),
  // The release type's choices fitting the panel (album-inspector.e2e.ts).
  releaseTypeFit: at("release-type-fit"),
  // The page never scrolling past the shell (album-inspector.e2e.ts).
  inspectorPage: at("inspector-page"),
  // Opening without a wait, and the panel's slide (album-inspector.e2e.ts), one per test.
  inspectorDoubleClick: at("inspector-double-click"),
  inspectorSlide: at("inspector-slide"),
  // Custom fields (custom-fields.e2e.ts), one per test.
  fieldsApply: at("fields-apply"),
  fieldsTypes: at("fields-types"),
  fieldsEntry: at("fields-entry"),
  // Settings → Custom fields (custom-fields-settings.e2e.ts), one per test.
  settingsFields: at("settings-fields"),
  settingsOptions: at("settings-options"),
  // Folder and list descriptions (descriptions.e2e.ts).
  descriptions: at("descriptions"),
  // Trash (trash.e2e.ts), one per test.
  trashList: at("trash-list"),
  trashFolder: at("trash-folder"),
  // "Find a folder" in Move to… (folder-finder.e2e.ts).
  folderFinder: at("folder-finder"),
  // Recovery prompts (recovery.e2e.ts), one per test.
  recoveryDestination: at("recovery-destination"),
  recoveryName: at("recovery-name"),
  // Album deletion (album-trash.e2e.ts).
  albumTrash: at("album-trash"),
  // The Trash view (trash-view.e2e.ts), one per test.
  trashViewFolders: at("trash-view-folders"),
  trashViewAlbums: at("trash-view-albums"),
  // Settings → Data's usage meter (usage.e2e.ts).
  usage: at("usage"),
  // The search palette (search.e2e.ts), one per test.
  searchResults: at("search-results"),
  searchOpening: at("search-opening"),
  // The ways into Help from inside the app (help-ways-in.e2e.ts, TON-315).
  helpWaysIn: at("help-ways-in"),
  // Palette commands (palette-commands.e2e.ts), one per test.
  paletteCommands: at("palette-commands"),
  paletteRecent: at("palette-recent"),
  // The sharing dialog (sharing-dialog.e2e.ts).
  sharingDialog: at("sharing-dialog"),
  // Roles in the dialog and for the recipient (share-roles.e2e.ts, TON-190): the owner and the person invited.
  roleOwner: at("role-owner"),
  roleInvitee: at("role-invitee"),
  // The invite field's suggestions (invite-suggestions.e2e.ts, TON-294): the owner, someone they invited, and someone
  // who invited them.
  peopleOwner: at("people-owner"),
  peopleFriend: at("people-friend"),
  peopleSharer: at("people-sharer"),
  // The People page and a person's page (people-page.e2e.ts, TON-295): the owner and the person they share with.
  rosterOwner: at("roster-owner"),
  rosterFriend: at("roster-friend"),
  // ⌫ removes the focused album from the list on view (album-trash.e2e.ts, TON-228).
  backspaceRemove: at("backspace-remove"),
  // The glyph on shared folders and lists (sharing-glyph.e2e.ts, TON-227).
  sharingGlyph: at("sharing-glyph"),
  // Move to position… from the palette (move-to-position.e2e.ts, TON-230).
  moveToPosition: at("move-to-position"),
  // Selecting albums and acting on them together (selection.e2e.ts, TON-231).
  albumSelection: at("album-selection"),
  // Editing a share together (share-editing.e2e.ts, TON-191): the owner and the editor, one pair per test.
  editOwner: at("edit-owner"),
  shareEditor: at("share-editor"),
  revokeOwner: at("revoke-owner"),
  revokedEditor: at("revoked-editor"),
  // An editor's unsent writes across a reload and a sign-out (share-editing.e2e.ts, TON-212).
  unsentOwner: at("unsent-owner"),
  unsentEditor: at("unsent-editor"),
  // Pasting, Share and Delete inside a share (share-editing.e2e.ts, TON-213).
  pasteOwner: at("paste-owner"),
  pasteEditor: at("paste-editor"),
  // An editor's shortcuts, Move to and deletions inside a share (share-editing.e2e.ts, TON-195).
  toolsOwner: at("tools-owner"),
  toolsEditor: at("tools-editor"),
  // Invitations (invitations.e2e.ts): the owner, the recipient, and someone else.
  invitingOwner: at("inviting-owner"),
  invitedAnna: at("invited-anna"),
  invitedBen: at("invited-ben"),
  // A new invitation announced in the open app (invitations.e2e.ts, TON-129).
  noticingOwner: at("noticing-owner"),
  noticedViewer: at("noticed-viewer"),
  // Guest pages (guest.e2e.ts).
  guestOwner: at("guest-owner"),
  // Shared with me (shared-with-me.e2e.ts): an owner and a viewer.
  sharingOwner: at("sharing-owner"),
  sharingViewer: at("sharing-viewer"),
  // Viewing shared content (shared-viewing.e2e.ts): an owner and a viewer.
  viewingOwner: at("viewing-owner"),
  viewingViewer: at("viewing-viewer"),
  // Shared folders and lists in the sidebar's tree (shared-tree.e2e.ts).
  sidebarOwner: at("sidebar-owner"),
  sidebarViewer: at("sidebar-viewer"),
  // Sharing previews on moves and recovery (sharing-impact.e2e.ts): an owner and the person they share with.
  impactOwner: at("impact-owner"),
  impactViewer: at("impact-viewer"),
  // Copying a share into one's own collection (share-copy.e2e.ts, TON-133).
  copyOwner: at("copy-owner"),
  copyViewer: at("copy-viewer"),
  // Shared content in search (shared-search.e2e.ts): an owner and the person they share with.
  searchOwner: at("search-owner"),
  searchViewer: at("search-viewer"),
  // Admin → Admissions (admission.e2e.ts): a member, who has no Admin.
  adminOutsider: at("admin-outsider"),
  // Settings → Profile (settings-profile.e2e.ts), one per test.
  profileName: at("profile-name"),
  profileGuard: at("profile-guard"),
  // The avatar's color and the About text (settings-profile.e2e.ts, TON-296).
  profileColor: at("profile-color"),
  // Favorite albums in Settings → Profile (settings-profile.e2e.ts, TON-297).
  profileFavorites: at("profile-favorites"),
  // Settings → Account (settings-account.e2e.ts), one per test.
  emailChanger: at("email-changer"),
  emailCanceller: at("email-canceller"),
  // Recovering a sign-in email (email-recovery.e2e.ts), one per test.
  recoverMember: at("recover-member"),
  recoverCancelled: at("recover-cancelled"),
  // Deleting an account (account-deletion.e2e.ts), one per test.
  deleter: at("deleter"),
  exporter: at("exporter"),
  exportBeforeDeleting: at("export-first"),
  hostile: at("hostile"),
  phone: at("phone"),
  phoneOptions: at("phone-options"),
  phoneSearch: at("phone-search"),
  // Phone touch targets (mobile.e2e.ts, TON-218).
  phoneTargets: at("phone-targets"),
  // A phone's Mine and Shared (mobile.e2e.ts, TON-134): the sharer and the person shared with.
  phoneSharer: at("phone-sharer"),
  phoneViewer: at("phone-viewer"),
  // A phone's path from the top bar's name (mobile.e2e.ts, TON-153): the person and the one sharing with them.
  phonePath: at("phone-path"),
  phonePathSharer: at("phone-path-sharer"),
  // Pull to refresh in an iPhone Home Screen app (mobile.e2e.ts, TON-139).
  phonePull: at("phone-pull"),
  // A phone's views opening at their top (mobile.e2e.ts, TON-157).
  phoneScrolled: at("phone-scrolled"),
  // A phone's cards: labels, a link's tap, and no hover left behind (mobile.e2e.ts, TON-167).
  phoneCards: at("phone-cards"),
  deleteCancel: at("delete-cancel"),
  // Keyboard-only walkthroughs (walkthrough.e2e.ts, TON-93), one per test.
  walker: at("a11y-walker"),
  arrival: at("a11y-arrival"),
  guide: at("a11y-guide"),
  // Passkeys (passkeys.e2e.ts, TON-143).
  passkeyHolder: at("passkey-holder"),
  // Worst-case text at every width (worst-case.e2e.ts, DRIFT-025).
  worstCase: at("worst-case"),
} as const;

/** An address with no account. */
export const nobody = at("nobody");

/** New addresses for the email change and recovery tests; none has an account. */
export const newAddresses = {
  moved: at("moved-here"),
  unused: at("never-used"),
  // Where email-recovery.e2e.ts recovers accounts to.
  recovered: at("recovered-here"),
  notRecovered: at("not-recovered"),
} as const;

/** An address the creator invites in admission.e2e.ts; it has no account. */
export const invitee = at("admission-invitee");

/** The people who join in admission.e2e.ts, one per test; none has an account until then. */
export const joiners = {
  member: at("joining-member"),
  elsewhere: at("joining-elsewhere"),
  withdrawn: at("joining-withdrawn"),
} as const;

/** Where the setup project saves the creator's signed-in browser state. */
export const creatorState = "playwright/.auth/creator.json";
