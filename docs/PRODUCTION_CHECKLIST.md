# Production deployment checklist

This checklist is for a **staging deployment with fictional records first**. It does not configure a hosting account or contain secrets. Set secrets in the hosting provider's private environment-variable settings, never in Git or `NEXT_PUBLIC_*` variables.

## 1. Create separate staging services

- Create an empty PostgreSQL database for staging. Do not point staging at the local or production database.
- Choose Cloudinary for hosted document storage and configure uploads as authenticated assets. The app serves these through workspace-authorized routes; do not make the Cloudinary assets public. Local MinIO listens only on the developer's computer and is not reachable by a hosted app. Existing MinIO objects do not move automatically.
- Set up an SMTP account and a sender address the account is allowed to use.
- Keep database and storage backups separate from the service being backed up. Confirm that a backup can be restored before adding real client files.

## 2. Configure the hosted app

Use the names in [.env.example](../.env.example) as a checklist. At minimum, staging needs:

- `DATABASE_URL` for the staging PostgreSQL database.
- `AUTH_SECRET` and `NEXTAUTH_URL` for the deployed HTTPS address.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `AUTH_EMAIL_FROM` for verification and password-reset email.
- `FILE_STORAGE_PROVIDER=cloudinary`, plus `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` for the server-side Cloudinary SDK.
- `GROQ_API_KEY` (or numbered Groq keys) and `GROQ_MODEL` only if AI extraction is enabled for staging.

The reverse proxy must set a trustworthy client address in `CF-Connecting-IP`, `X-Real-IP`, or the final entry of `X-Forwarded-For`. Portal throttling uses that address without storing it in plain text. If the production server receives no address header, portal API requests fail closed with a setup error.

## 3. Deploy and migrate staging

1. Deploy the Next.js Node application using the host's supported Next.js runtime.
2. Confirm the staging `DATABASE_URL` points to the separate staging database.
3. Back up that empty staging database, place its direct (unpooled) Neon connection URL in the ignored local `.env.staging.local` file with `DEPLOY_TARGET=staging`, then run `npm run db:migrate:staging`. The staging config rejects non-Neon and pooled hosts and does not read `.env.local`. Use Neon’s pooled URL later for the Vercel app runtime. Migrations `0015_next_solo.sql` and `0016_blushing_living_tribunal.sql` add portal rate-limit records and default new financial records to unconfirmed.
4. Confirm uploads appear in Cloudinary as `image/authenticated` assets and cannot be opened through a public asset URL. Verify the app can still open and download them through its authenticated routes.
5. Test signup, email verification, password reset, portal email codes, portal expiry/revocation, uploads/downloads, AI review, reports, exports, and mobile layouts using fictional people and files.
6. Test a database restore and the storage recovery process before calling the staging setup ready for a real-client pilot.

## 4. Data handling decisions

- Document Trash has no automatic purge. Trashed files remain stored until a user permanently deletes them from the Trash screen; that action also removes the stored file.
- Keep real client records out of staging. Before production, choose an approved retention and deletion process and verify that deletion covers both database records and stored objects.
- FBR notice drafts are templates for professional review. FilerFrame does not submit responses to FBR or automatically maintain official statutory deadlines.

Deployment and email provider configuration are not verified by local tests or `npm run build`.
