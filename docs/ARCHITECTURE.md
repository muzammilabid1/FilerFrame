# Architecture and folder responsibilities

## Framework and backend

Next.js App Router renders the document and controls URLs. React client components provide the interactive practice workspace. TanStack Query still handles browser caching and data refresh; TanStack Start and TanStack Router are no longer the active framework.

The independent-backend migration includes Auth.js credentials, local password reset, optional Google OAuth, Drizzle/PostgreSQL schema, workspace membership and scoped CRUD routes, private staff and guest uploads, hashed capability links, and server-side AI extraction. MFA, OAuth consent and some alternate social sign-in flows still call Base44. See [migration status](INDEPENDENT_MIGRATION.md) for the current boundary.

## Folder map

| Folder                             | Responsibility                                                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `src/app`                          | URLs, layouts, metadata, providers, error/404 boundaries and `/api/time`                                                        |
| `src/app/(practice)`               | Professional pages wrapped by the shared auth gate and sidebar layout; the group name adds no URL segment                       |
| `src/app/client/[token]`           | Public document-submission entry point, outside the professional layout                                                         |
| `src/features/<module>/pages`      | The feature's page UI and local interaction state                                                                               |
| `src/features/<module>/components` | Forms, dialogs and views owned by that feature                                                                                  |
| `src/features/<module>/lib`        | Feature rules and helpers, such as extraction review or reminder milestones                                                     |
| `src/features/<module>/config`     | Feature vocabulary and templates, such as service types or message templates                                                    |
| `src/features/<module>/services`   | Browser calls to the same-origin Next.js API                                                                                    |
| `src/components/ui`                | Existing low-level shadcn components                                                                                            |
| `src/components/common`            | Reusable page headers, badges, fields, empty states and cards                                                                   |
| `src/components/layout`            | Sidebar, top bar, navigation configuration and responsive shell                                                                 |
| `src/lib/data`                     | Entity adapters (`client.js`), query hooks (`queries.js`) and activity logging (`activity.js`)                                  |
| `src/lib`                          | Small cross-feature utilities: formatting, URL building, query-client creation and public configuration                         |
| `src/lib/server`                   | Drizzle database and schema, Auth.js configuration, workspace authorization, portal services, private storage and AI extraction |
| `src/app/api`                      | Auth.js endpoints and authenticated or capability-token Next.js API handlers                                                    |
| `drizzle`                          | Drizzle Kit PostgreSQL migrations and schema snapshots                                                                          |
| `base44/entities`                  | Source schemas used for entity validation metadata and importing existing exports                                               |
| `base44/functions`                 | Legacy Base44 handlers retained for reference while auth integrations are migrated                                              |
| `base44/shared`                    | Legacy server functions and generated shared domain rules                                                                       |
| `scripts`                          | Shared-rule synchronization and read-only HTTP smoke checks                                                                     |
| `tests`                            | Local tests with fake services and fictional records                                                                            |
| `legacy/base44`                    | Inactive original framework wiring and original setup instructions                                                              |

Do not create an empty folder just to match this list. A module has only the subfolders it needs. Keep small components together by purpose; split business rules and reusable operations when they have their own responsibilities.

## Existing URLs

| Module                 | URL                                                               |
| ---------------------- | ----------------------------------------------------------------- |
| Dashboard              | `/`                                                               |
| Clients                | `/clients`, `/clients/[clientId]`                                 |
| Cases                  | `/cases`, `/cases/[caseId]`                                       |
| Document requests      | `/requests`, `/requests/[requestId]`                              |
| Staff preview          | `/preview/[requestId]`                                            |
| Client portal          | `/client/[token]`                                                 |
| Documents / AI         | `/documents`, `/ai-reader`                                        |
| Financial work         | `/wealth`, `/tax-history`                                         |
| Practice workflow      | `/notices`, `/tasks`, `/calendar`, `/reminders`, `/communication` |
| Reporting and workspace | `/reports`, `/settings`                              |
| Authentication         | `/login`, `/register`, `/forgot-password`, `/reset-password`      |
| Utility                | `/api/time`                                                       |

## Data flow

```text
Next.js page -> feature UI -> query hooks -> same-origin API route
                                         -> workspace authorization -> Drizzle data access -> PostgreSQL
                         -> private filesystem or configured AI provider
```

The practice UI waits for the single shared auth query after hydration. Every staff route verifies an active workspace membership on the server. Guest portal routes require a request-specific capability token. The QueryClient belongs to its provider; it is not a shared server-side singleton.

New accounts create a solo-lawyer workspace. The active schema uses `workspace_id` to scope practice data. The active schema has no Firm/Solo `demo_mode`; the `Client` table replaces the legacy `DemoClient` name. The importer still accepts Base44 exports under their original entity names.

The guest portal validates a random 64-character hex link token using its SHA-256 hash in PostgreSQL, then requires a short-lived code sent to the saved client email. A signed, short-lived HttpOnly cookie gates request data, questionnaire writes and uploads. Links are checked for expiry, revocation and request state on each call. Uploads are bounded and checked against the requested item and file signature before private storage. Guest file contents never enter the URL or browser referrer. Full production hardening remains separate work.

## Retained Base44 backend functions

| Function             | Caller and responsibility                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| `createClientLink`   | Signed-in practice user; validate readable request and mode, issue an expiring link                      |
| `revokeClientLink`   | Signed-in practice user; validate readable link/request and mode, revoke the link                        |
| `extractDocument`    | Signed-in practice user; validate readable document and mode, sign its actual file and invoke extraction |
| `getClientPortal`    | Verified guest session bound to the request-specific capability token; return only the allowed projection |
| `saveClientAnswers`  | Verified guest session; update only existing questions on the linked request                              |
| `submitClientUpload` | Verified guest session; validate and save a requested private file                                         |

The new routes replace the portal and extraction operations above. The original handlers remain in `base44/` but are not called by those feature services. Password reset, MFA and OAuth consent are still Base44-connected auth features. Workspace membership is the current record boundary; per-client assignment permissions are not implemented.

## Rules shared between browser and backend

`npm run sync:backend` generates legacy Base44 copies of the pure checklist and extraction rules. Sources stay in their feature modules; generated copies carry a header. This keeps those retained legacy handlers self-contained without importing React or browser SDK code from `src/`.

After editing one of those source modules: synchronize, format, run tests and build. Do not hand-edit the generated copies.
