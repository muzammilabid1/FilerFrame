# Migration and deployment notes

The active runtime is Next.js App Router with Auth.js, Drizzle ORM and PostgreSQL. The local migration also includes workspace-scoped API routes, hashed client portal links, private uploads and server-side AI document extraction. The Next.js runtime does not call Base44 services; the importer and archived source files remain for migration reference.

## Local setup

Use Node.js 22.13 or newer. Copy `.env.example` to `.env.local`, then set:

- `DATABASE_URL` to a PostgreSQL database.
- `AUTH_SECRET` to a long random secret and `NEXTAUTH_URL` to the app origin.
- `PRIVATE_UPLOAD_DIR` to a persistent directory outside `public` when using local file storage.
- For local object-storage testing, request a MinIO AIStor Free license from the official MinIO pricing page and save the downloaded file as `minio.license` in the repository root. This file is ignored by Git. Set `FILE_STORAGE_PROVIDER=minio` and the `MINIO_*` values in `.env.local`, create `.env.minio` with matching server credentials, then run `npm run storage:minio:up`.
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

## Private file storage

`FILE_STORAGE_PROVIDER=local` stores files on local disk. Set it to `minio` to use local MinIO AIStor or to `s3` for hosted S3-compatible storage. MinIO's API and console are bound to `127.0.0.1:9000` and `127.0.0.1:9001`; use the `MINIO_*` variables in `.env.local`, create the configured bucket in the MinIO console, and keep the service available while running the app. Use `npm run storage:minio:down` to stop it without deleting its data volume, and `npm run storage:minio:logs` to see its logs. The ignored `.env.minio` file holds matching local MinIO credentials for Docker, and `minio.license` holds the AIStor Free license. Never commit either file.

The server uses the same S3 client for MinIO, AWS S3, or another compatible provider. When switching from MinIO, set `FILE_STORAGE_PROVIDER=s3` and configure `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET_NAME`, `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY`. For AWS, `S3_ENDPOINT` may be blank; for R2 or another custom endpoint, set it. Never put these credentials in `NEXT_PUBLIC_*` variables or commit them.

Migration `0012` adds `StoredFile.storage_provider` with a `local` default. Existing records therefore continue reading from local disk. New files are tagged as `minio` or `s3` based on the selected provider. Changing provider settings does not copy old objects; keep MinIO running until its files are deliberately migrated to the new bucket. The app serves files through authenticated/workspace-scoped routes and does not make the bucket public.

The checked-in Compose file uses the official MinIO AIStor container for local testing and binds both ports to loopback. It requires a MinIO AIStor Free license at `./minio.license`; local object-storage upload/download is not verified until the image starts and an upload is tested. Do not expose this local test server to the internet.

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

Registration uses a six-digit email code sent through configured SMTP; client portal access also requires a code sent to the saved client email. Live delivery has not been verified. Optional Google sign-in uses Auth.js. MFA and MCP consent are not implemented locally. Workspace membership is the current data boundary; per-client assignment permissions are not implemented.

The AI adapter calls Groq's OpenAI-compatible Chat Completions API from the server and never sends the provider key to the browser. Images are sent as image inputs; PDFs are parsed locally for selectable text before the text is sent. Scanned PDFs need to be uploaded as images. No live API call has been verified, so extraction accuracy and account-specific free-tier limits remain unverified. Groq states that inference inputs and outputs are not retained by default, with limited temporary retention possible for reliability or abuse monitoring; review its current data controls before using real client documents.

## Historical framework migration

The earlier TanStack Start to Next.js move retained Base44-managed files and legacy handlers for reference. They are not used by the current CRUD, portal, upload or AI feature services. No Base44 deployment, remote schema change or live record update has been performed.
