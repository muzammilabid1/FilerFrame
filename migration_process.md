# FilerFrame migration process and handoff

**Updated:** 19 November 2026  
**Purpose:** Give the next developer or assistant a reliable starting point, and help a beginner understand how this project is arranged.

## Read this first when continuing in a new chat

This repository is the local FilerFrame tax-practice platform. The active app is **Next.js App Router + React + PostgreSQL + Drizzle ORM**. Its API runs inside Next.js Route Handlers. It is not an Express app, NestJS app, or separate backend server.

Before changing code, read these files in order:

1. `AGENTS.md` for the working rules and security boundaries.
2. `docs/PROJECT_CONTEXT.md` for the product purpose and current limits.
3. `docs/ARCHITECTURE.md` for the current folders and request paths.
4. `docs/FEATURE_STATUS.md` for what the product actually does and its limits.
5. `docs/INDEPENDENT_MIGRATION.md` for the Base44-to-local-backend status.
6. This file for the migration history and handoff.

The owner is learning the codebase at a beginner level. Explain a feature by tracing a real example from its screen through its data request, API handler, service, and database. Define unfamiliar terms briefly. The owner's [expense-tracker repo](https://github.com/muzammilabid1/expense-tracker/tree/main) is a learning reference, not a folder template to copy. That repo separates `frontend/` and `backend/`; this project keeps the API in the same Next.js application and organizes larger UI work by feature.

## What the platform does

FilerFrame is a tax-practice platform initially focused on solo lawyers. Signup creates a solo workspace. Owners can rename it in Settings. New workspaces start empty.

## Stack in plain language

| Part                     | Technology                                | Beginner meaning                                                                                                   |
| ------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Pages and interactive UI | Next.js App Router, React, JavaScript/JSX | The screens people visit and use.                                                                                  |
| API/backend              | Next.js Route Handlers in TypeScript      | Server endpoints that receive browser requests, check them, and return data.                                       |
| Database access          | Drizzle ORM with PostgreSQL               | Drizzle translates typed JavaScript/TypeScript operations into SQL for PostgreSQL.                                 |
| Login and sessions       | Auth.js, bcrypt password hashes           | Auth.js manages login sessions; bcrypt stores a one-way password hash instead of the original password.            |
| Browser data refresh     | TanStack Query                            | Keeps loaded lists in browser memory and refreshes them after changes. It is not the old TanStack Start framework. |
| Private uploads          | Local filesystem adapter                  | Files stay outside the public website folder and are served only after access checks.                              |
| AI extraction            | Server-side OpenAI adapter                | The browser asks the server to process a file; the secret API key stays on the server.                             |

The linked expense-tracker has a NestJS/GraphQL backend. As a teaching comparison, think of a Nest resolver as the place that receives a request, a service as the reusable business work, and the database layer as storage access. In FilerFrame, the nearest equivalents are a Next.js API route, a server service, and the Drizzle store/schema. The concepts are similar; the frameworks are different.

## Current folder map

```text
src/
  app/                    Browser URLs, shared layouts, and API endpoints
    (practice)/           Professional pages inside the signed-in practice shell
    api/                  Login, data, portal, upload, and AI endpoints
    client/[token]/       Client-facing document portal page
  features/               UI and rules grouped by product feature
  components/
    ui/                   Low-level shared UI building blocks
    common/               Reusable headers, cards, fields, and status badges
    layout/               Sidebar, top bar, navigation, and page shell
  lib/data/                Browser-side adapters that call same-origin APIs
  lib/server/              Auth, authorization, Drizzle, storage, portal, and AI code
base44/
  entities/                Local Base44 entity schemas used by metadata/import tooling
  functions/               Legacy handlers retained while Base44 callers remain
  shared/                  Shared domain rules and generated backend copies
drizzle/                   PostgreSQL migration SQL and Drizzle snapshots
scripts/                   Importer, shared-rule sync, and HTTP smoke check
tests/                     Unit and mocked API/auth/portal checks
docs/                      Product scope, feature status, architecture, migration notes
legacy/base44/             Original framework wiring and historical instructions
.migration-backup/         Ignored snapshot from before the Next.js migration
```

The modern structure here is not “one folder per technical layer everywhere.” A route file stays small, the page and rules for one feature live together under `src/features/<feature>`, and truly shared pieces live under `src/components` or `src/lib`. That keeps feature work together while leaving Next.js route discovery in `src/app`.

## Example: follow the Clients screen to PostgreSQL

Suppose a signed-in professional opens `/clients`:

1. **Next.js finds the URL.** `src/app/(practice)/clients/page.jsx` loads the feature page. The `(practice)` parentheses make a route group; they do not become part of the URL.
2. **The feature draws the screen.** `src/features/clients/pages/ClientsPage.jsx` renders the list, filters, and add-client dialog. `useCollection` loads clients and cases.
3. **A browser adapter makes the request.** `src/lib/data/client.js` sends a same-origin request to `/api/data/clients`. `src/lib/data/queries.js` keeps the results in TanStack Query's browser cache.
4. **The API route guards the request.** `src/app/api/data/[resource]/route.ts` calls `requireWorkspaceUser()`. That checks the Auth.js session and rechecks that the user still belongs to the workspace.
5. **The entity service applies rules.** `src/lib/server/entity-service.ts` validates fields, limits the query, checks referenced records against the same workspace, and adds the authenticated workspace ID.
6. **The store talks to the database.** `src/lib/server/store.ts` builds Drizzle queries. `src/lib/server/schema.ts` defines tables; `src/lib/server/database.ts` creates the PostgreSQL connection.
7. **The result comes back.** The API returns JSON, the browser adapter resolves it, and React Query gives the data to the screen.

```text
Browser screen
  -> feature page and query hook
  -> same-origin Next.js API route
  -> session + current workspace check
  -> validation and workspace-scoped service
  -> Drizzle store and table schema
  -> PostgreSQL
```

The practice layout also has an `AuthGate`, but that is only a screen-level sign-in prompt. API routes still perform their own authorization. Never treat the visual gate as database security.

## Other important flows

- **Registration/login/reset:** Auth pages live in `src/app` and `src/features/auth`; their API routes live under `src/app/api/auth`. Passwords use bcrypt hashes. Registration requires a one-time six-digit email code; password reset uses one-time hashed tokens. Gmail SMTP delivery needs credentials and has not been verified live. MFA, OAuth consent and some alternate social login paths still depend on Base44.
- **Client document portal:** `src/app/client/[token]/page.jsx` displays a separate client page. A long request-specific token starts an email-code challenge to the client's saved email. Protected API routes also require a signed, short-lived HttpOnly cookie before returning data, saving answers or uploading. The professional dashboard does not expose private file paths.
- **AI extraction:** `src/app/api/ai/extract/route.ts` and `src/lib/server/ai-extraction.ts` read private files on the server. Extracted values need professional review, and existing approved corrections must be retained.
- **Solo workspace:** New signups create a solo-lawyer workspace. The old `Workspace.practice_type` column is removed by migration 0002; it does not control access.

- **Cleanup migrations:** Migration 0001 removes Research/Feedback. Migration 0002 removes `Workspace.practice_type` and adds registration-code storage; existing accounts are marked verified to preserve access. Migration 0003 adds client-portal verification-code storage.

## Migration work completed locally

1. **Base44 UI project to Next.js App Router:** Existing feature screens were brought into `src/app` and `src/features`; the UI and its workflows are meant to remain intact.
2. **Independent backend work:** Local Route Handlers, server services, Auth.js email/password login and registration, workspace-scoped CRUD, private local uploads, capability-token portal operations, a server-side AI adapter, password reset, and an importer were added.
3. **Prisma to Drizzle:** Prisma code/configuration was replaced with Drizzle schema and store code. The current schema is `src/lib/server/schema.ts`; migration files are under `drizzle/`; the importer uses Drizzle.
4. **Migration notes:** `README.md`, `docs/ARCHITECTURE.md`, `docs/FEATURE_STATUS.md`, `docs/INDEPENDENT_MIGRATION.md`, and this handoff describe the local design and remaining gaps.

The checked-in Drizzle SQL is a starting baseline for the supported database states documented in `docs/INDEPENDENT_MIGRATION.md`. It has **not** been applied to a live or remote database. No Base44 schema, production deployment, or existing Base44 records were changed by this local work.

## Cleanup completed during this review

- Removed root `vite.config.js` and `wrangler.jsonc`: the active root scripts use `next dev`, `next build`, and `next start`, and the root Next.js runtime has no references to those old config files. Their pre-migration copies remain in `.migration-backup/`.
- Removed the empty `src/generated/` directory and empty `.tanstack/` temporary cache.
- Kept `src/routeTree.gen.ts`, `src/start.js`, `src/server.js`, and Base44 error-capture files as legacy compatibility/reference files. The original route tree is still imported by `legacy/base44/router.jsx`; the owner’s instructions say not to edit it.
- Kept `base44/`, `legacy/base44/`, the ignored migration backup, and `@base44/sdk`: there are still Base44 authentication callers, local entity source schemas, shared rules, and migration reference material.
- Kept `.wrangler/` because it contains local SQLite/runtime state. It is ignored by Git and is not application source; do not delete it as “old code” without separately deciding that local state can be discarded.

## What is still incomplete or unverified

- MFA, OAuth consent, and some alternate social sign-in operations still use Base44. Do not remove the SDK until all active callers are migrated and checked.
- Registration, portal verification and password-reset email use Nodemailer with Gmail SMTP. Delivery depends on dedicated Gmail SMTP credentials and has not been tested live.
- There is no Base44 export yet. `scripts/import-base44-export.ts` exists, but existing records and file binaries have not been imported.
- The importer needs a destination workspace that already exists. Start with a dry run, review its output, then only apply to the intended local database. Its usage is `npm run import:base44 -- --source <export-folder> --workspace-id <id> [--apply]`.
- The configured local PostgreSQL migration was applied and its schema changes verified. This does not prove production deployment, real email, real AI-provider calls, or a production security review.
- Private uploads currently use local disk; production multi-instance storage, backups, retention, and recovery still need a deliberate storage plan.
- Workspace authorization exists, but per-client assignment permissions and production firm/tenant administration are not implemented.
- AI extraction must be confirmed by a professional. Do not treat a missing value as zero, silently replace approved values, or describe a prepared draft as an official FBR submission.

## Local commands for the next developer

Use Node.js 20.19 or newer and npm. Copy the variable names from `.env.example` into a local `.env.local`; keep secrets server-only and do not paste them into chat or commit them.

```powershell
npm ci
npm run db:migrate
npm run dev
```

Useful checks after local changes:

```powershell
npm run lint
npm test
npx tsc --noEmit
npm run build
npm run format:check
npm run db:generate
```

`DATABASE_URL` must point to a safe local development database before running migrations or importer apply mode. Do not point it at a production or Base44-managed database to test this work. The default URL in configuration is only a local convenience; it does not mean a database is installed or reachable.

## Recommended continuation order

1. Check this file and the feature-status docs against the actual files before assuming any migration is complete.
2. Provision a disposable local PostgreSQL database and verify the Drizzle migration there.
3. Exercise the login, reset, workspace CRUD, client portal, upload, and AI review flows in the browser against that local database.
4. When the owner has a Base44 export, inspect its shape and workspace mapping, run the importer without `--apply`, review counts and validation results, then import into a disposable database before deciding how to import into the intended database.
5. Migrate remaining Base44 authentication callers. Only then reconsider the Base44 SDK and old runtime files, while keeping the source entity definitions or a deliberate replacement for them.
6. Keep `docs/FEATURE_STATUS.md` and this handoff aligned with observed code and verification. Clearly label mocked tests, local database checks, and live provider checks separately.

Preserve existing client, case and workflow records. Feedback interview data is explicitly removed by migration 0001 as requested. Do not deploy or change live Base44 data during local cleanup.

## Solo-only schema cleanup — 23 November 2026

- Renamed the active PostgreSQL table and Drizzle model from `DemoClient` to `Client`. Migration `0011_rename_demo_client_to_client.sql` was applied to the local database and preserves existing client IDs and rows. The local table contains one client row after the rename.
- Kept `base44/entities/DemoClient.jsonc` and the export importer’s `DemoClient` input mapping only for compatibility with a future Base44 export. The importer writes those rows into `Client`.
- Removed active `demo_mode` columns, the unused `DemoProfessional` table, and unused `assigned_to` columns from client, case, deadline, notice, and task records through migrations. Old Base44 entity definitions and historical migrations still show old names; they are not the active Next.js schema.
- Removed demo-only labels/sample financial defaults from user-facing screens and replaced hard-coded `Ali Raza` actor values with the signed-in practice owner’s name.
- The app is still not production-ready: MFA/OAuth consent and alternate sign-in paths retain Base44 dependencies; production email delivery, persistent cloud file storage/backups, live AI integration, deployment security and full authorization/feature verification still need work. See `docs/FEATURE_STATUS.md` and `docs/INDEPENDENT_MIGRATION.md`.
