# FilerFrame working instructions

## Current runtime

The owner requested migration from TanStack Start to **Next.js App Router**. Use `README.md`, `docs/PROJECT_CONTEXT.md`, `docs/ARCHITECTURE.md` and `docs/FEATURE_STATUS.md` for the current architecture and scope. The original starter instructions are retained at `legacy/base44/AGENTS.md` for reference; their TanStack-specific route, Vite and publish instructions do not describe the active runtime.

- Keep the existing UI in JavaScript/JSX. Use TypeScript for new Next.js backend routes and server services in the independent-backend migration.
- Keep `src/app` route files small. Put feature UI, rules and services under `src/features/<module>`.
- Use native `next/link` and `next/navigation`. Use `buildHref` for encoded dynamic identifiers and query parameters.
- Preserve the existing UI, all feature routes, client/case relationships, and saved user/workspace/business data during cleanup.
- The initial product is solo-lawyer only. `workspace_id` scopes practice data; do not add Firm/Solo demo-mode columns or filtering.
- Use shared UI primitives from `src/components/ui`, shared presentation in `components/common`, and app chrome in `components/layout`.

## Backend migration boundary

- The target backend is Next.js API Route Handlers in `src/app/api` with reusable server services in `src/lib/server`.
- Use PostgreSQL through Drizzle ORM. Every practice data query must include the signed-in workspace ID, and linked records must be checked against that same workspace.
- Use Auth.js sessions on the server. Recheck current workspace membership for protected API requests; do not trust client-supplied ownership IDs or roles.
- Browser code calls same-origin API routes and never imports Drizzle or server-only code.
- Keep database, Auth.js, AI and storage credentials server-only. Never expose them through `NEXT_PUBLIC_*` variables.
- Client portal endpoints require a long random request-specific capability token before reading or writing records. Keep expiry, revocation, bounded uploads, private storage and restricted response projections.
- During migration, old Base44 integrations may remain until replacements work. Do not add new Base44 calls, remove a dependency until all its callers are migrated, and keep `docs/INDEPENDENT_MIGRATION.md` accurate.
- `base44/` is the source for the legacy entity export and backend rules; do not deploy or change live Base44 data as part of local migration work.

## Rendering and authentication

- The practice layout uses one AuthGate; it is only a UI gate. Endpoint and entity authorization remain necessary.
- Resolve browser authentication after hydration. Do not access browser storage in render or share a signed-in SDK instance on the server.
- Auth and client portal pages stay outside the professional sidebar/layout.
- Preserve same-origin return destinations. Auth.js manages independent sessions and local password reset; email verification and MFA are not implemented locally yet. OAuth consent and some alternate social sign-in flows still call Base44.
- Do not cache client-link content publicly or send its token in referrers.
- Retained original Base44-managed files (`src/server.js`, `src/lib/error-capture.js`, `src/lib/error-capture.server.js`) are inactive in Next.js: leave them unchanged. Do not edit the old generated route tree.

## Scope and verification

- Preserve real user/workspace/business records during schema cleanup. Do not claim production readiness while migration dependencies or authorization rules remain incomplete.
- AI assists professionals; missing values are not zero and output needs review. Preserve review evidence and never silently overwrite approved values.
- A draft, opening WhatsApp, and a government submission are different events. Label each accurately.
- Do not deploy or change live schemas merely to validate local edits.
- Run `npm run lint`, meaningful tests, `npm run build`, and `npm run format:check` after changes. For shared-rule edits run `npm run sync:backend` first.
- Keep `docs/FEATURE_STATUS.md` accurate. Distinguish code inspection, mocked tests and actual live integration verification.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
