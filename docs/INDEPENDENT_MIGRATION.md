# Independent backend migration

Migration from Base44 to a self-hosted Next.js and PostgreSQL application is in progress. This page tracks what is implemented in this checkout; it does not claim the app is ready for independent production use.

## Implemented locally

- Replaced Prisma with a Drizzle ORM PostgreSQL schema in `src/lib/server/schema.ts`, preserving active business entities and adding users, workspaces, workspace membership, stored files and password reset tokens. Legacy `DemoClient` exports are mapped into the active `Client` table.
- Added Drizzle migrations. Migration 0001 removes Research/Feedback; migration 0002 adds hashed email-verification code storage and removes the obsolete workspace practice-type column. Existing accounts are marked verified by migration 0002 to preserve access.
- Added Auth.js email/password login and registration for solo-lawyer workspaces. Registration now sends a short-lived six-digit verification code through configured SMTP; unverified password logins are rejected.
- Added one-time password reset tokens stored as hashes, generic email responses, one-hour expiry, a Nodemailer SMTP adapter and session-version invalidation after reset. Optional Google OAuth can sign in an existing local account.
- Replaced the shared CRUD adapter with same-origin Next.js API routes. Server routes require a current workspace membership, scope record reads and writes to that workspace, bound list sizes, validate scalar values, check linked records belong to the same workspace, and restrict writes for viewer roles.
- Migrated client portal link creation/revocation, capability-token reads, questionnaire answers, uploads and access logs to Next.js routes. Portal access also requires a short-lived code sent to the client's saved email; a signed HttpOnly session cookie gates protected reads and writes. Tokens are cryptographically random, only their SHA-256 hashes are stored, guest content is not publicly cached, and the token is excluded from referrers.
- Added configurable private local storage for staff and guest uploads. Files are size/type/signature checked and stored under random names outside `public`; staff downloads require membership and guest uploads require the link token.
- Migrated AI document extraction to a server-side Groq adapter. It reads private files on the server, parses selectable PDF text locally, sends image inputs to Groq vision, and keeps `GROQ_API_KEY` out of the browser. Re-extraction preserves prior approved/corrected review rows. Scanned PDFs must be uploaded as page images.
- Added workspace isolation tests for list, read, create, update, and cross-workspace relationships.
- Added tests for one-time capability token storage, request-only guest payloads, revoked-link rejection and preservation of reviewed extraction values.
- Added password reset tests for generic responses, expiry, one-time use and session invalidation.
- Added a dry-run-first importer for exports arranged as `<EntityName>.json` files. Each file may contain a raw array, `{ "items": [] }`, or `{ "records": [] }`.

## Product cleanup update — 19 November 2026

The app is initially for solo lawyers: signup has no Firm/Solo selector, and Settings has no practice-type conversion. Research/Feedback was removed. The task page has a mobile-friendly board/list and client forms do not assign mock professionals.

## Remaining integration work

- The Next.js runtime no longer calls Base44 services and the `@base44/sdk` dependency has been removed. Optional Google sign-in uses Auth.js. MFA and MCP consent are not implemented locally. Gmail SMTP credentials are not configured, so live email delivery is not verified.
- Registration, portal verification and password reset email require server-only Gmail SMTP credentials and a sender matching that account. Live email delivery has not been tested.
- Private storage currently uses the configured local filesystem. Multi-instance/cloud object storage and backup/retention policy are not implemented.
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
4. For existing records, export Base44 entities into separate JSON files, create/register the destination workspace, and first run the importer without `--apply`. The dry run checks the file shapes, record IDs and date values and reports counts; it does not check database relationships. Applying runs all imported rows in one transaction, so a foreign-key or other database error rolls the import back.

Do not put service credentials in `NEXT_PUBLIC_*` variables. No Base44 deployment, remote schema change, or data import was performed by this migration work.
