# Migration and deployment notes

The active runtime is Next.js App Router with Auth.js, Drizzle ORM and PostgreSQL. The local migration also includes workspace-scoped API routes, hashed client portal links, private uploads and server-side AI document extraction. See [the independent migration tracker](INDEPENDENT_MIGRATION.md) for what still depends on Base44.

## Local setup

Use Node.js 22.13 or newer. Copy `.env.example` to `.env.local`, then set:

- `DATABASE_URL` to a PostgreSQL database.
- `AUTH_SECRET` to a long random secret and `NEXTAUTH_URL` to the app origin.
- `PRIVATE_UPLOAD_DIR` to a persistent directory outside `public`.
- `SMTP_USER`, `SMTP_PASS`, and `AUTH_EMAIL_FROM` for outgoing email through Nodemailer and Gmail SMTP. Use a dedicated Gmail account and an App Password.
- `GROQ_API_KEY` if you want live document extraction; it must remain server-only. The free tier is rate-limited. Image files go to Groq's vision model; selectable PDF text is extracted locally first. Scanned PDFs must be uploaded as page images.
- Optional Google OAuth credentials. Google sign-in only accepts accounts already in the local database.

Then install packages and apply the checked-in database migrations:

```powershell
npm ci
npm run db:migrate
npm run dev
```

For later database changes, update `src/lib/server/schema.ts`, run `npm run db:generate`, review the new SQL under `drizzle/`, and then apply it with `npm run db:migrate`.

Registration creates a local user and Solo workspace. Registration, portal verification and password-reset codes are sent through the configured SMTP account. It does not import Base44 users, records or file contents.

On an empty database, the Drizzle baseline creates the schema. On a complete database created by the previous Prisma migrations, it records the baseline without changing tables or rows. If the database has all 21 earlier tables but no password-reset table, it adds only `session_version` and `PasswordResetToken`. Other partial schemas stop for inspection before any application-table changes are made.

## Importing a later Base44 export

The owner has no export yet. `scripts/import-base44-export.ts` accepts one `<EntityName>.json` file per entity. A file can contain a raw array, `{ "items": [] }` or `{ "records": [] }`.

Create/register the destination workspace, then run the importer in dry-run mode first:

```powershell
npm run import:base44 -- --source ./base44-export --workspace-id <workspace-id>
```

The dry run checks record shapes and dates and prints counts; it does not verify foreign-key relationships. Applying writes all selected entities in one transaction, and database errors roll the import back. Apply only after reviewing the export and target workspace:

```powershell
npm run import:base44 -- --source ./base44-export --workspace-id <workspace-id> --apply
```

The importer preserves record IDs and timestamps, adds the selected workspace ID, omits raw client-link tokens, and skips Base44 file URLs and binary data. Existing link hashes can validate previously issued links until their expiry or revocation, but staff cannot recover or display the original link secret; issue fresh links for future sharing. Existing files need a separate download and upload step before their records can use local storage. No export or database import has been run.

## Deployment limits

The app has not been deployed or tested against a live PostgreSQL instance. Before using a host, confirm that its Node.js runtime and filesystem are persistent. The current private storage adapter writes local files; ephemeral serverless filesystems or multiple app instances need an object-storage adapter and backup policy.

Registration uses a six-digit email code sent through configured SMTP; client portal access also requires a code sent to the saved client email. Live delivery has not been verified. MFA, OAuth consent and Microsoft/Apple/Facebook sign-in still call Base44. The Base44 SDK remains until those auth flows are migrated. Workspace membership is the current data boundary; per-client assignment permissions are not implemented.

The AI adapter calls Groq's OpenAI-compatible Chat Completions API from the server and never sends the provider key to the browser. Images are sent as image inputs; PDFs are parsed locally for selectable text before the text is sent. Scanned PDFs need to be uploaded as images. No live API call has been verified, so extraction accuracy and account-specific free-tier limits remain unverified. Groq states that inference inputs and outputs are not retained by default, with limited temporary retention possible for reliability or abuse monitoring; review its current data controls before using real client documents.

## Historical framework migration

The earlier TanStack Start to Next.js move retained Base44-managed files and legacy Base44 handlers for reference. They are not the implementation used by the current CRUD, portal, upload or AI feature services. No Base44 deployment, remote schema change or live record update has been performed.
