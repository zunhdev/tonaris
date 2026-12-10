# Tonaris

A personal workspace for saving, organizing, annotating, and revisiting music albums across streaming services. Owners share folders and lists to view or to edit, and by view-only link. Tonaris also offers AI collection management through MCP and a full export of your own data.

## Project status

The first version (milestones M0–M11) is built, and the creator is testing it by hand. It is a creator-hosted, invite-only web app. Desktop supports full collection management, while mobile browsers support browsing and search. The Spotify, Apple Music, Qobuz, Tidal, YouTube Music, and MCP integrations passed their feasibility gates (G1–G3) in October 2026.

## Documents

| Document | Purpose | IDs |
| --- | --- | --- |
| [Product requirements](docs/product-requirements.md) | Source of truth for behavior, scope, permissions, quality, and acceptance | `FR-NN.M`, `X-`, `Q-`, `AC-`, `G1`–`G3` |
| [Design spec](docs/design-spec.md) | Design system, information architecture, screens, and interaction flows | `DS-` |
| [Tech spec](docs/tech-spec.md) | Stack, architecture, data, sync, MCP, operations, verification, and delivery plan | `TS-` |
| [Deploying](docs/deploy.md) | Production builds, Docker images, settings and deploy steps, for any host | — |
| [Audits](docs/audits/) | Dated requirement audits and the decisions taken in them | — |
| [Spikes](docs/spikes/) | Dated feasibility spike reports (M1), with their evidence in `tooling/fixtures/` | — |

## Repository layout

A Bun workspace (tech spec TS-05):

| Path | Package | Purpose |
| --- | --- | --- |
| `apps/web` | `@tonaris/web` | TanStack Start web app: UI and server-rendered public pages. All data goes through the API. |
| `apps/api` | `@tonaris/api` | Standalone Elysia API service: `/v1` REST, sync stream, MCP, auth, jobs. |
| `packages/domain` | `@tonaris/domain` | Framework-free business logic: commands, queries, policies, schemas, normalization. |
| `packages/db` | `@tonaris/db` | Drizzle schema, migrations, repositories. |
| `packages/providers` | `@tonaris/providers` | Link parsing, MusicBrainz and Cover Art Archive clients, provider adapters. |
| `packages/ui` | `@tonaris/ui` | Design system: tokens, primitives, patterns. |
| `tooling` | `@tonaris/tooling` | Repository tooling: workspace checks, seeds and the reference workload, export validator, MCP client verification, and the M1 spikes. |
| `docs` | — | Product requirements, design spec, tech spec, audits. |

Packages may depend only on these internal packages (TS-02):

```
web       → domain, ui; api for types only (its Eden client, TS-29)
api       → domain, db, providers
db        → domain
providers → domain
tooling   → domain, db, providers
```

Installs are *isolated*, so a package can import only what it declares; an undeclared workspace import fails at runtime. `bun run check:workspace` enforces the allowed edges and exact version pinning (TS-07). The web app's dependency on the API must be a devDependency, and oxlint rejects anything but `import type` from `@tonaris/api` (or any import of `@tonaris/db`) in `apps/web`. oxlint also keeps `packages/domain` free of frameworks, databases, and Node or Bun modules and globals, because the web app runs its normalization and schemas in the browser.

## Development

Requires the Bun release in `.bun-version`; with [mise](https://mise.jdx.dev), `mise install` sets up Bun (`mise.toml`). Bun is the only runtime: no Node is needed (TS-05).

```sh
bun install --frozen-lockfile   # install exactly what bun.lock records
bun run check                   # everything below, in order; run before opening a PR
bun run format:check            # oxfmt (bun run format to fix)
bun run lint                    # oxlint with type-aware rules (bun run lint:fix to fix)
bun run typecheck               # TypeScript 7 `tsc --noEmit` in every package
bun run check:workspace         # layering and pinning rules, Bun's release in step everywhere
bun run check:refs              # rule IDs, paths and scripts that point nowhere; unarchived OpenSpec changes
bun run check:specs             # openspec validate --all --strict
bun run db:check                # migrations match the schema (drizzle-kit check, no-diff generate)
bun run openapi:check           # the committed OpenAPI document matches the API routes
bun test                        # all tests but the finished spikes' (bunfig.toml); the integration tests need the local Postgres
bun run test:e2e                # Playwright browser tests of the web app (needs Chromium)
bun run --cwd apps/web test:perf  # TS-120 performance run on the reference workload; not part of check
bun run pictures                # the Help pages' pictures, from the demo collection of invented albums; not part of check
bun run build                   # production bundles: apps/api/dist (bin/*.js) and apps/web/dist
```

Production builds, the Docker images and the deploy steps are in [docs/deploy.md](docs/deploy.md). Docker is used only there and in CI; locally everything runs natively.

**CI** (`.github/workflows/ci.yml`, TS-124) runs on every pull request and push to `main`. *Static checks* runs the checks above that need no services, plus `oasdiff breaking` against the base branch's OpenAPI document; the "Protect main" ruleset requires it. The *Tests* job (Postgres and Mailpit as service containers, `bun test`, Playwright) is **commented out for now to save runner minutes**. So `bun run check`, which runs everything, is required locally before every push. Actions are pinned to commit SHAs.

Tooling: oxlint (`.oxlintrc.json`), oxfmt (`.oxfmtrc.json`; Markdown is not auto-formatted), TypeScript 7 with a shared `tsconfig.base.json` that each package extends. Recommended editor extensions are listed in `.vscode/extensions.json`.

New dependencies are added with `bun add <name>` inside the package that uses them; `bunfig.toml` makes Bun write the exact version. Updates follow TS-07, through the `update-packages` and `update-tooling` skills (see [Claude Code skills](#claude-code-skills)):

```sh
bun run deps:check              # newer versions, through taze (taze.config.ts: 7-day cooldown, majors listed)
bun run deps:advisories         # advisories each dependency's own GitHub repository publishes, overrides included
bun audit                       # advisories in GitHub's reviewed database, transitive dependencies included
```

The browser tests run Playwright's test runner on Bun and need Chromium: `bunx --bun playwright install chromium` once. They build the web app and serve it with `vite preview` on port 3100, next to an API on port 3101 (`apps/api/src/e2e-server.ts`) that runs on a fresh schema of `tonaris_test`. They sign in with codes from Mailpit, so **Postgres and Mailpit must be running** (see [Running locally](#running-locally)).

The web app's sync client tests (`apps/web/src/client/sync`) run in `bun test` against the real API, which they start in a child process (`apps/api/src/test-server.ts`) on its own fresh schema of `tonaris_test`.

### Running locally

Postgres and Mailpit run natively on your machine, not in Docker; Docker is only for deployment builds (TS-06). You need:

- **Postgres 18** on `localhost:5432` with the `pg_trgm` extension available, for example through [DBngin](https://dbngin.com);
- **Mailpit**, which captures outgoing email: `brew install mailpit`, then `brew services start mailpit`.

```sh
bun run db:create                               # once: create the tonaris and tonaris_test databases
bun run db:migrate                              # apply the committed migrations to tonaris
CREATOR_EMAIL=you@example.com bun run seed:creator  # once: create your creator account
bun run seed:workload                           # optional: the 5,000-album reference workload (TS-120)
bun run seed:demo                               # optional: the demo collection of invented albums the Help pages show
bun dev                                         # web and api together; each reloads when you save
bun run mail:test                               # send one email to Mailpit
```

| Service | Address |
| --- | --- |
| Web app | http://localhost:3000: the workspace at `/c` (client-rendered, signed in only), sign-in at `/sign-in` (server-rendered) |
| API | http://localhost:3001: `/v1/health`, `/v1/me`, the OpenAPI document at `/v1/openapi.json`, sign-in at `/auth/*`, the host health check at `/healthz` |
| Postgres 18 | `localhost:5432`: database `tonaris` (`DATABASE_URL`), tests in `tonaris_test` (`TEST_DATABASE_URL`) |
| Mailpit | inbox at http://localhost:8025, SMTP on `localhost:1025` |

- The web app runs TanStack Start on Vite (`bun --bun vite dev`).
- **Signing in:** open http://localhost:3000, enter the creator's email, and take the code (or the link) from the Mailpit inbox. Sign-in never creates accounts: any other address gets a "no account" email. Sign out from the account menu at the top of the sidebar.
- **Reference workload:** `bun run seed:workload` gives `workload@tonaris.test` 5,000 albums in 250 lists and 60 folders, plus 3 collections shared with it by `workload-sharer-1@tonaris.test` to `-3`. Sign in as any of them. Every run replaces exactly those accounts' data with the same rows, IDs included, and leaves your own account alone. `WORKLOAD_ALBUMS=50000 bun run seed:workload` gives the owner 50,000 albums instead, the album limit (TON-287). `WORKLOAD_CONTAINERS=10000` gives it 10,000 folders and lists, mostly small lists, the folders-and-lists limit (TON-329).
- **Demo collection:** `bun run seed:demo` gives `robin@demo.tonaris.test` 24 invented albums in folders and lists, custom fields, a list shared by link, a folder shared with `sam@demo.tonaris.test` to edit, and a list from `mira@demo.tonaris.test`. `bun run pictures` seeds it into a `tonaris_pictures` database of its own, takes the Help pages' pictures in `apps/web/pictures/*.pictures.ts` with the covers drawn for those albums, and saves them as WebP in `apps/web/src/help/pictures/`. Run it again after changing a pictured screen.
- **Settings:** every setting has a local default, so none is needed to run locally. `.env.example` lists them all (TS-105). Bun reads a `.env` file from the directory a command runs in, such as `apps/api`.
- **Browsers:** the session cookie is `__Secure-` and `Secure` locally too, as in production (TS-70). Chrome and Firefox accept that on `http://localhost`; Safari does not, so sign in locally with Chrome or Firefox.
- The defaults connect as `postgres` without a password. Set `DATABASE_URL` or `TEST_DATABASE_URL` to use another server; production must set `DATABASE_URL`.
- Integration tests each run in a fresh, migrated schema of `tonaris_test` (`@tonaris/db/testing`), dropped afterwards.
- In watch mode, an app that crashes waits for a file change instead of exiting; stop everything with Ctrl+C.

### API contract

The API (`apps/api`, Elysia 2 RC) serves every resource under `/v1` (TS-09):

- **Errors** are RFC 9457 problems (`application/problem+json`) with `type: "about:blank"`, the status phrase as `title`, and a TS-27 `code` such as `not_found`, `validation_failed` or `internal_error`. Validation problems list each invalid input in `errors`. Unexpected errors are logged and answered without details.
- **OpenAPI 3.1** is generated from the routes' Zod schemas. After changing a route, run `bun run openapi:generate`, review the diff of `apps/api/openapi/v1.json` and commit it; `bun run openapi:check` fails while it is stale. Changes within `/v1` are additive only.
- **Clients:** the web app types its calls with Eden from the API's `type App` (`apps/web/src/api.ts`); native clients are generated from the OpenAPI document (TS-29).
- Routes that validate input declare `422: problemSchema` in their `response` map, so Eden and OpenAPI see the problem the API actually sends. Error statuses declared with `problemSchema` appear in the OpenAPI document as the shared `Problem` component.
- **Signed-in routes** declare `signedIn: true`, which resolves the request's `principal` (TS-30) and `account` from the session cookie, or answers `401` `unauthenticated` (`apps/api/src/auth/plugin.ts`). They also declare `401: problemSchema`.
- **Sign-in** is Better Auth with email codes (TS-70), served at `/auth/*` outside `/v1`. Only the endpoints sign-in and MCP's OAuth need are routed; see `apps/api/src/auth/`. Credentialed CORS is allowed for `WEB_ORIGIN` only (TS-102).
- **MCP** (`apps/api/src/mcp/`, TS-60–TS-62) is served at `/mcp` to AI clients with an OAuth access token bound to it. Better Auth is the authorization server; discovery documents are at `/.well-known/*`. The person consents on the web app's `/oauth/consent`, approves gated operations on `/approvals/{id}` (TS-64), and manages connections in Settings → Connections (`/v1/connections`). The [TON-22](docs/spikes/2026-10-21-g3-mcp-oauth.md) and [TON-23](docs/spikes/2026-10-21-g3-approvals.md) spikes explain how to try it in Claude, ChatGPT and Codex through a tunnel.
- **Security baseline** (`apps/api/src/security.ts`, TS-101/TS-102): every response carries `default-src 'none'` CSP, `nosniff` and HSTS. POSTs under `/v1` and `/auth` must be JSON (`415` otherwise), except the OAuth token and revocation endpoints, which take forms and never use cookies. Writes that carry cookies must come from `WEB_ORIGIN` (`403` otherwise). Bearer requests never use cookies.

### Design system

`packages/ui` holds the design system (design spec DS-10 to DS-20):

- **Tokens** live in `src/styles/tokens.css`, in three layers: OKLCH primitives, the dark theme's semantic tokens (`bg.*`, `fg.*`, `border.*`, `accent.*`, `status.*`, `focus`), and the shadcn variables mapped onto them. Tailwind utilities are named after the semantic tokens: `bg-panel`, `text-fg-secondary`, `border-strong`, `bg-accent-fill`. Tailwind's default palette, text sizes and shadows are switched off.
- **Components use semantic tokens only.** `bun test` fails if a component or app file names a primitive, or if a token change breaks a DS-14 contrast target.
- **Components** are shadcn's, on Base UI: `bun run ui:add <name>` copies one into `packages/ui/src/components`, where it is restyled to DS-15 (24, 28 and 32px controls) and imported as `@tonaris/ui/components/<name>`.
- **Fonts:** Inter Variable is bundled into the app's own assets; no font CDN.
- **CSP:** the web app sends a strict Content-Security-Policy with a per-request nonce (`apps/web/src/start.ts`, TS-101), in development too. Inline scripts and `<style>` elements without the nonce don't run, and neither does `eval`. Use stylesheets and Tailwind classes. Server-rendered pages, such as shared links and sign-in, can't use `style` attributes either; in the browser, React sets them through the DOM, which the CSP allows. `packages/domain` imports Zod through `src/zod.ts`, which keeps Zod from probing for `eval` in browsers.

### Database changes

Migrations are generated from the Drizzle schema in `packages/db/src/schema/`, reviewed, and committed (TS-17):

1. Change the schema.
2. `bun run db:generate --name <what_changed>` writes `packages/db/migrations/<timestamp>_<name>/migration.sql` and a snapshot. Read the SQL; it is what production will run.
3. `bun run db:migrate` applies it locally; `bun test` runs the integration tests against it.
4. Commit the schema change and the migration together. `bun run db:check` fails while the schema has changes without a migration.

Notes:

- Don't edit a migration once it is merged; fix forward with a new one. Changes follow expand/contract, so a deploy never breaks the running version.
- `drizzle-kit push` is never used against shared databases.
- Generated migration files are excluded from oxfmt, so they stay exactly as drizzle-kit wrote them.

### Spec changes (OpenSpec)

Feature and Design issues each get exactly one [OpenSpec](https://github.com/Fission-AI/OpenSpec) change, in the same branch and PR as the code. Chore, Spike, and Bug issues get none.

In Claude Code:

1. `/openspec-propose <what to build>` creates `openspec/changes/<name>/` with a proposal, spec deltas, a design, and tasks. Add `x-linear: TON-<n>` to the change's `.openspec.yaml`, using exactly that key, because `--strict` rejects any other unknown key.
2. `/openspec-apply-change` implements the tasks.
3. Once review is done, `/openspec-archive-change` is the PR's last commit. It moves the change to `openspec/changes/archive/` and merges its deltas into `openspec/specs/`.

Notes:

- `openspec/config.yaml` gives every change the project context and per-artifact rules (TS-133).
- The CLI is pinned as a devDependency. Outside Claude Code, run it as `bunx --bun openspec …`.
- In Claude Code, a SessionStart hook in `.claude/settings.json` puts `node_modules/.bin` on PATH, so OpenSpec's skills can call `openspec` directly. That needs Node 20.19 or later on PATH; `bun run check:specs` works without Node.
- OpenSpec's skills live in `.agents/skills/`, and `.claude/skills/openspec-*` links to them (OpenSpec 2.0, TON-304).
- After upgrading `@fission-ai/openspec`, run `bunx --bun openspec update` and commit the regenerated `.agents/skills/openspec*` files and links.

### Claude Code skills

Besides OpenSpec's, `.claude/skills/` holds the repository's own skills (TON-202). Claude Code uses them when a request matches, or you can call one by name, such as `/publish-pr`.

| Skill | What it does |
| --- | --- |
| `update-packages` | Upgrades npm packages and the GitHub Actions pins in one Chore PR: taze, a 7-day cooldown, and both advisory sources (TS-07) |
| `update-tooling` | Upgrades Bun, and the Postgres and Mailpit images, with every pin in step |
| `publish-pr` | Runs the pre-push checks and opens the PR. Its description must pass `bun run pr:budget`: at most 80 words for a Bug, Chore or Spike, 120 for a Feature or Design |
| `review-pr` | Reviews a PR on three axes (spec, repository rules, correctness beyond the diff), using fresh reviewers whose findings need evidence |
| `audit-drift` | On request, finds drift between the specs, architecture and code, and repeated mistakes. Records it in [docs/audits/drift-ledger.md](docs/audits/drift-ledger.md) and files the confirmed findings in Linear |
| `diagnose` | Builds a loop that fails on a bug before guessing at causes, using the lessons of the flaky-test hunts |
| `break-ui` | Fills a screen with realistic worst-case data, then reports what breaks |
| `mobile-polish` | Phone-browser symptoms, their causes and fixes |
| `plain-writing` | Rules for plain, specific prose in PRs, issues and docs |

Some are adapted from public MIT collections; see `.claude/skills/THIRD_PARTY_NOTICES.md`.

## Working conventions

- **IDs are stable.** Linear issues and OpenSpec changes cite the rule IDs they implement, such as `FR-07.9`, `DS-12`, or `TS-08`.
- **Change promises in the requirements first.** When product behavior changes, update the requirements before the design or tech spec, and add a change-log entry.
- **OpenSpec grows change by change.** Capability specs in `openspec/specs/` build up as changes are archived; the requirements are not bulk-converted. See [Spec changes](#spec-changes-openspec) and the tech spec's delivery section (TS-132).

Work is planned in Linear (team `TON`); [docs/linear-plan.md](docs/linear-plan.md) maps the seed plan's keys to its issues.
