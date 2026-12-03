# FilerFrame

FilerFrame is a workspace-based tax-practice management prototype for Pakistani tax professionals, initially focused on solo lawyers. Registration verifies the owner email before sign-in. A separate capability-link client document portal is available.

The frontend uses **Next.js App Router** and React. The independent backend uses Drizzle ORM with PostgreSQL, Auth.js email/password sessions and password reset, workspace-scoped CRUD, a local client portal, private uploads and AI document extraction through a server-side provider adapter. Optional Google sign-in uses Auth.js. MFA and MCP consent are not implemented in the Next.js app. See [independent backend migration status](docs/INDEPENDENT_MIGRATION.md) before running this checkout.

## Read these first

- [Product scope](docs/PROJECT_CONTEXT.md): what this prototype is for.
- [Feature status](docs/FEATURE_STATUS.md): implemented code, incomplete connections and remaining work.
- [Architecture](docs/ARCHITECTURE.md): folder purposes and request flow.
- [Migration and deployment](docs/MIGRATION.md): what changed and what must be verified before sharing the migrated app.
- [Production deployment checklist](docs/PRODUCTION_CHECKLIST.md): staging services, private storage, backups and end-to-end verification.
- [Migration process and assistant handoff](migration_process.md): beginner-friendly folder tour, completed migrations and next steps.

## Run locally

Use Node.js 20.19 or newer, with npm.

```powershell
npm ci
```

Create `.env.local` using [.env.example](.env.example). The local backend requires a PostgreSQL `DATABASE_URL`, an `AUTH_SECRET`, and `NEXTAUTH_URL`. Registration, portal verification and password reset email use Nodemailer with SMTP settings. AI document extraction needs a server-only Groq API key. The Next.js runtime does not call Base44 services.

```powershell
npm run dev
```

Run `npm run db:migrate`, then open <http://localhost:3000> and register a local account. Registration creates a new solo workspace; it does not import Base44 users or records.

Client, case, task and related record CRUD uses the local PostgreSQL API. Staff and guest portal uploads use private local storage under `PRIVATE_UPLOAD_DIR`; guest links store only token hashes. AI extraction sends private file bytes to the configured Groq API from the server. See [independent backend migration status](docs/INDEPENDENT_MIGRATION.md).

## Verify

```powershell
npm run lint
npm test
npm run build
npm run format:check
```

For read-only HTTP checks against a running production server:

```powershell
npm start
# In another terminal:
npm run test:smoke
```

The tests use mocks and fictional records. They do not verify PostgreSQL deployment, import a Base44 export, spend AI credits, send WhatsApp messages, or upload client files.

## Where code belongs

```text
src/
  app/                   Next.js routes, layouts, metadata and providers
  features/              Feature modules: pages, components, rules and services
  components/
    ui/                  Existing shadcn UI primitives
    common/              Reusable presentation components
    layout/              Shared sidebar, top bar and page shell
  lib/data/               Browser data adapters for the same-origin Next.js API
  lib/server/             Auth.js, Drizzle schema and data access, authorization, private storage and AI calls
base44/
  entities/              Source schemas used to generate PostgreSQL models and import files
docs/                    Scope, architecture, feature inventory and migration notes
tests/                   Transport, access, upload, extraction and navigation checks
```

The old Base44 server handlers, authentication screens and TanStack app wiring have been removed. A few original Base44-managed files remain in `src/` as inactive reference files and are **not part of the Next.js runtime**. The `base44/entities/` schemas and `scripts/import-base44-export.ts` remain only to support a future import of exported records. The old root Vite and Wrangler configuration files were removed; their originals and the previous source/manifests remain in ignored `.migration-backup/`. No environment files were copied into that backup. The ignored `.wrangler/` folder is local runtime state and is preserved because it contains SQLite files.

## Deploy

Deploy the Next.js application to a host that supports the Next.js Node runtime and persistent private storage, or configure a production object-storage adapter before hosting on an ephemeral filesystem. Set the server-only PostgreSQL, Auth.js and AI provider variables. `npm run build` creates `.next/`; `npm start` serves that build.

No remote deployment, database migration or export import was performed as part of this local migration.
