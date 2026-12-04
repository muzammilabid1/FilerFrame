# Independent backend migration

Migration from Base44 to a self-hosted Next.js and PostgreSQL application is in progress. This page tracks what is implemented in this checkout; it does not claim the app is ready for independent production use.

## Implemented locally

- Replaced Prisma with a Drizzle ORM PostgreSQL schema in `src/lib/server/schema.ts`, preserving active business entities and adding users, workspaces, workspace membership, stored files and password reset tokens. Legacy `DemoClient` exports are mapped into the active `Client` table.
- Added Drizzle migrations. Migration 0001 removes Research/Feedback; migration 0002 adds hashed email-verification code storage and removes the obsolete workspace practice-type column. Existing accounts are marked verified by migration 0002 to preserve access.
- Added Auth.js email/password login and registration for solo-lawyer workspaces. Registration now sends a short-lived six-digit verification code through configured SMTP; unverified password logins are rejected.
- Added one-time password reset tokens stored as hashes, generic email responses, one-hour expiry, a Nodemailer SMTP adapter and session-version invalidation after reset. Optional Google OAuth can sign in an existing local account.
- Replaced the shared CRUD adapter with same-origin Next.js API routes. Server routes require a current workspace membership, scope record reads and writes to that workspace, bound list sizes, validate scalar values, check linked records belong to the same workspace, and restrict writes for viewer roles.
- Migrated client portal link creation/revocation, capability-token reads, questionnaire answers, uploads and access logs to Next.js routes. Portal access also requires a short-lived code sent to the client's saved email; a signed HttpOnly session cookie gates protected reads and writes. Tokens are cryptographically random, only their SHA-256 hashes are stored, guest content is not publicly cached, and the token is excluded from referrers. Migration 0015 adds database-backed request throttling using keyed hashes of proxy-supplied client addresses; the production proxy must provide a trusted address header.
- Added private local disk, configurable S3-compatible storage, and Cloudinary storage for staff and guest uploads. Cloudinary assets use the authenticated delivery type; app downloads still require workspace authorization and use a short-lived signed URL only from the server. Files are size/type/signature checked and stored under random names. MinIO remains the local test target.
- Migrated AI document extraction to a server-side Groq adapter. It reads private files on the server, parses selectable PDF text locally, sends image inputs to Groq vision, and keeps `GROQ_API_KEY` out of the browser. The reader supports manually added fields, status filters for saved reviews, confirmation before re-analysis, and reopening an accepted review. Empty extraction results explain when a file is unrelated or contains no readable tax values; the server no longer makes an automatic second AI request for an empty result. Accepted extraction workpapers are linked to the document/client/case and export to CSV or a multi-sheet `.xlsx`; they remain separate from financial records. Scanned PDFs must be uploaded as page images.
- Added workspace isolation tests for list, read, create, update, and cross-workspace relationships.
- Added tests for one-time capability token storage, request-only guest payloads, revoked-link rejection and preservation of reviewed extraction values.
- Added password reset tests for generic responses, expiry, one-time use and session invalidation.
- Communication Center now selects requests for the chosen client and case and reuses the secure-link card to prepare the WhatsApp request message. Tax summaries and history comparisons exclude unconfirmed financial records.
- Documents in Trash can be restored or permanently deleted with confirmation. Permanent deletion removes the stored file; automatic purge is not enabled.
- Tax summary and year-on-year outputs include only explicitly confirmed financial records. Migration 0016 changes the database default for new records to unconfirmed without changing existing values; review older rows before relying on them.
- Added a dry-run-first importer for exports arranged as `<EntityName>.json` files. Each file may contain a raw array, `{ "items": [] }`, or `{ "records": [] }`.

## Product cleanup update — 19 November 2026

The app is initially for solo lawyers: signup has no Firm/Solo selector, and Settings has no practice-type conversion. Research/Feedback was removed. The task page has a mobile-friendly board/list and client forms do not assign mock professionals.

## Remaining integration work

- The Next.js runtime no longer calls Base44 services and the `@base44/sdk` dependency has been removed. Optional Google sign-in uses Auth.js. MFA and MCP consent are not implemented locally. Gmail SMTP credentials are not configured, so live email delivery is not verified.
- Registration, portal verification and password reset email require server-only Gmail SMTP credentials and a sender matching that account. Live email delivery has not been tested.
- Local MinIO is running through `compose.minio.yaml`. A test PDF was successfully downloaded from MinIO; its document record, stored-file metadata and object were later removed at the owner's request. Local Cloudinary credentials and an authenticated PDF upload/download probe were verified; Vercel variables and the full hosted FilerFrame upload/download flow still need verification. Backup and retention policy still need review.
- Follow [the production deployment checklist](PRODUCTION_CHECKLIST.md) to configure staging PostgreSQL, SMTP, hosted private storage, trusted proxy headers and backup/restore. No hosted service was provisioned by this local code change.
- `GROQ_API_KEY` and an available Groq model are needed for live AI extraction. The owner previously reported one successful extraction; repeatability, free-tier limits and extraction quality have not been systematically verified.
- Existing UI pages have not all been exercised against the new database API. Data import, foreign-key behavior and authorization have not been checked against a live PostgreSQL instance.
- The importer does not move file binaries. Base44 file references remain metadata until those files are downloaded and copied to the new private storage.
- Workspace members can access records in their workspace; per-client assignment permissions and finer-grained sharing rules are not implemented.
- No Base44 export is available yet. The importer is built and dry-run-first, but it has not imported records.

## Solo-only schema cleanup — 23 November 2026

The active schema is solo-only: demo-mode columns, the unused `DemoProfessional` table, and unused professional-assignment columns were removed through additive migrations. Migration `0011` renames `DemoClient` to `Client`; existing client IDs and records are preserved. The importer remains compatible with Base44's legacy `DemoClient.json` export name. User-facing demo disclaimers and hard-coded sample lawyer names were replaced with workspace/user-aware behavior. The original entity schema files and older SQL migrations still contain historical names for import/reference; they are not part of the active Next.js runtime.

## Local setup needed to continue

1. Create a PostgreSQL database and set the server-only `DATABASE_URL` in `.env.local`.
2. Set a random `AUTH_SECRET` and `NEXTAUTH_URL`. Configure Gmail SMTP using `SMTP_USER`, `SMTP_PASS`, and `AUTH_EMAIL_FROM` for registration, portal verification and password reset. Add `GROQ_API_KEY` to `.env.local` if you want provider-based AI extraction.
3. Run `npm run db:migrate` to create or baseline the tables, then `npm run dev`.

### Local object storage and later cloud storage

Files may be stored on local disk (`FILE_STORAGE_PROVIDER=local`), local MinIO AIStor (`FILE_STORAGE_PROVIDER=minio`), hosted Cloudinary (`FILE_STORAGE_PROVIDER=cloudinary`), or hosted S3-compatible storage (`FILE_STORAGE_PROVIDER=s3`). Cloudinary needs `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`; keep them server-only. Local MinIO uses `.env.minio` for container credentials and `MINIO_*` values in `.env.local`; request an AIStor Free license and save it as ignored `minio.license` in the repository root, then start it with `npm run storage:minio:up`. Create the bucket shown in `MINIO_BUCKET_NAME` through `http://127.0.0.1:9001`, then run the app. Compose binds MinIO to loopback for local testing. Existing MinIO objects are not copied automatically to Cloudinary; keep local storage on MinIO and configure Vercel separately for Cloudinary. Migration `0012` was applied to the local `filerframe` database; existing records default to `local`, and their bytes are not automatically copied to MinIO.

Do not put service credentials in `NEXT_PUBLIC_*` variables. No Base44 deployment, remote schema change, or data import was performed by this migration work.
