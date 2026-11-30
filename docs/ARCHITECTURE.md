# Architecture and folder responsibilities

## Framework and backend

Next.js App Router renders the document and controls URLs. React client components provide the interactive practice workspace. TanStack Query still handles browser caching and data refresh; TanStack Start and TanStack Router are no longer the active framework.

The independent backend includes Auth.js credentials, local password reset, optional Google OAuth, Drizzle/PostgreSQL schema, workspace membership and scoped CRUD routes, private staff and guest uploads, hashed capability links, and server-side AI extraction. The Next.js runtime has no Base44 service calls. MFA and MCP consent are not implemented locally. See [migration status](INDEPENDENT_MIGRATION.md) for the current boundary.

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
| `src/lib`                          | Small cross-feature utilities: formatting, URL building and query-client creation                                               |
| `src/lib/server`                   | Drizzle database and schema, Auth.js configuration, workspace authorization, portal services, private storage and AI extraction |
| `src/app/api`                      | Auth.js endpoints and authenticated or capability-token Next.js API handlers                                                    |
| `drizzle`                          | Drizzle Kit PostgreSQL migrations and schema snapshots                                                                          |
| `base44/entities`                  | Source schemas used for entity validation metadata and importing existing exports                                               |
| `scripts`                          | Base44 export importer and read-only HTTP smoke checks                                                                           |
| `tests`                            | Local tests with fake services and fictional records                                                                            |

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

## Migration-only files

`base44/entities/` is retained as the source format for generating entity validation metadata and translating a future export. `scripts/import-base44-export.ts` writes imported records into PostgreSQL. These files are not loaded by the Next.js runtime. Auth.js handles local password sessions and optional Google sign-in. MFA and MCP consent are not implemented. Workspace membership is the current record boundary; per-client assignment permissions are not implemented.
