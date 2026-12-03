# FilerFrame code map

Use this as a starting index when someone asks where a page or behavior lives. Most features follow this path:

```text
URL page -> src/app route -> feature page -> browser data hook/service -> /api route -> server service -> Drizzle schema -> PostgreSQL
```

The route file usually connects the URL to the feature page. The feature page contains the user-facing screen. Server-only work belongs under `src/lib/server` and `src/app/api`; database table definitions are in `src/lib/server/schema.ts`.

## Pages and main code

| Platform area               | URL                                          | Page and important code                                                                                                                                           |
| --------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard                   | `/`                                          | [DashboardPage.jsx](../src/features/dashboard/pages/DashboardPage.jsx)                                                                                            |
| Clients and profile archive | `/clients`, `/clients/[clientId]`            | [ClientsPage.jsx](../src/features/clients/pages/ClientsPage.jsx), [ClientDetailPage.jsx](../src/features/clients/pages/ClientDetailPage.jsx)                      |
| Tax cases                   | `/cases`, `/cases/[caseId]`                  | [CasesPage.jsx](../src/features/cases/pages/CasesPage.jsx), case components under `src/features/cases/components`                                                 |
| Tasks                       | `/tasks`                                     | [TasksPage.jsx](../src/features/tasks/pages/TasksPage.jsx)                                                                                                        |
| Documents and Trash         | `/documents`                                 | [DocumentsPage.jsx](../src/features/documents/pages/DocumentsPage.jsx); Trash service is [document-trash.ts](../src/lib/server/document-trash.ts)                 |
| AI document reader          | `/ai-reader`                                 | [AiReaderPage.jsx](../src/features/ai-reader/pages/AiReaderPage.jsx), [ExtractionReviewTable.jsx](../src/features/ai-reader/components/ExtractionReviewTable.jsx) |
| Document request            | `/requests`, `/requests/[requestId]`         | Pages and forms under `src/features/requests`                                                                                                                     |
| Client portal               | `/client/[token]`                            | [ClientPortalPage.jsx](../src/features/client-portal/pages/ClientPortalPage.jsx); server rules in [portal-service.ts](../src/lib/server/portal-service.ts)        |
| Client tax history          | `/tax-history`                               | [TaxHistoryPage.jsx](../src/features/tax-history/pages/TaxHistoryPage.jsx)                                                                                        |
| Wealth reconciliation       | `/wealth`                                    | [WealthPage.jsx](../src/features/wealth/pages/WealthPage.jsx)                                                                                                     |
| Reports and workpapers      | `/reports`                                   | [ReportsPage.jsx](../src/features/reports/pages/ReportsPage.jsx), report builders under `src/features/reports/lib`                                                |
| FBR notices                 | `/notices`                                   | [NoticesPage.jsx](../src/features/notices/pages/NoticesPage.jsx)                                                                                                  |
| Calendar and reminders      | `/calendar`, `/reminders`                    | Features under `src/features/calendar` and `src/features/reminders`                                                                                               |
| Communication               | `/communication`                             | [CommunicationPage.jsx](../src/features/communication/pages/CommunicationPage.jsx)                                                                                |
| Practice settings           | `/settings`                                  | [SettingsPage.jsx](../src/features/settings/pages/SettingsPage.jsx)                                                                                               |
| Login and registration      | `/login`, `/register`, password reset routes | Pages and services under `src/features/auth`; server handlers under `src/app/api/auth`                                                                            |

## Backend and data

| Responsibility                                              | Where to look                                                                          |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Table definitions and relations                             | [schema.ts](../src/lib/server/schema.ts)                                               |
| Database connection                                         | `src/lib/server/database.ts`                                                           |
| Shared database query adapter                               | [store.ts](../src/lib/server/store.ts)                                                 |
| Workspace-scoped general data API                           | `src/app/api/data/[resource]/route.ts` and `src/app/api/data/[resource]/[id]/route.ts` |
| Workspace session and membership check                      | [require-workspace-user.ts](../src/lib/server/require-workspace-user.ts)               |
| Generic data validation and same-workspace reference checks | [entity-service.ts](../src/lib/server/entity-service.ts)                               |
| Private uploaded-file storage                               | [private-storage.ts](../src/lib/server/private-storage.ts)                             |
| Staff file read route                                       | `src/app/api/files/[documentId]/route.ts`                                              |
| Client portal links, code verification and uploads          | [portal-service.ts](../src/lib/server/portal-service.ts), `src/app/api/portal`         |
| Authentication configuration                                | `src/lib/server/auth.ts`; handlers under `src/app/api/auth`                            |
| Database migration history                                  | `drizzle/`; latest migration is [0016_blushing_living_tribunal.sql](../drizzle/0016_blushing_living_tribunal.sql) |
| Public portal throttling                                    | [portal-rate-limit.ts](../src/lib/server/portal-rate-limit.ts), applied to public `/api/portal` routes |
| Base44 data import (future export)                          | `scripts/import-base44-export.ts`; it is an importer, not active runtime code          |

## AI extraction: prompt and flow

The server-side extraction prompt is the `extractionPrompt()` function near the top of [ai-extraction.ts](../src/lib/server/ai-extraction.ts). It tells the model to read the uploaded file, create labels from values actually printed, avoid inventing values, and return a draft for lawyer review. The rest of that file reads the private file, calls Groq, validates the result and saves extraction state. The API entry point is `src/app/api/ai/extract/route.ts`; browser-side request helpers are under `src/features/ai-reader/services`.

To change what the AI is instructed to do, start with `extractionPrompt()` and then inspect its caller and the extraction tests. Do not put provider secrets in the browser code.

## Documents, database and recovery

Document metadata and extraction fields live in the PostgreSQL `Document` table; the actual bytes are stored in the configured private storage service (currently the local MinIO setup), referenced by `Document.file_uri` through `StoredFile`. Moving a document to Trash sets `Document.deleted_at` and `Document.deleted_by`; it does not delete the MinIO object. Active document APIs, staff file reads, AI extraction and client portal history ignore trashed records. The trash APIs are `src/app/api/documents/trash/route.ts`, `src/app/api/documents/[documentId]/trash/route.ts` and `src/app/api/documents/[documentId]/restore/route.ts`. The owner chose manual retention: no automatic purge runs. A lawyer can deliberately remove a trashed document and its private object through `src/app/api/documents/[documentId]/permanent/route.ts`; the UI action is in `DocumentsPage.jsx`.

Client profiles use Archive / Restore on the client screen. This keeps the client and their case history available for the practice while excluding the profile from active views. The generic data API does not permanently delete records.

Communication Center filters open document requests to the selected client and case. It reuses the request page's [ClientLinkCard](../src/features/requests/components/ClientLinkCard.jsx) to generate a request-specific secure link and prepare the WhatsApp draft. The raw link is shown once when created; only a hash is stored, so old plaintext links cannot be recovered.

Financial reports and tax history include only explicitly confirmed `FinancialRecord` rows. Unconfirmed rows are shown for lawyer review on Tax History and can be confirmed there. Migration 0016 changes the default for new rows to unconfirmed but does not revise existing records; older rows need review.

FBR notice and calendar pages explain that they track work and dates entered by the practice; they do not file with FBR or automatically verify statutory deadlines.

## Client tax history: what the page actually uses

There is no dedicated `TaxHistory` table. The page groups a selected client's `FinancialRecord` rows by category and label, then compares their `tax_year` and amount values. It also links the client's existing documents and cases and generates questions when a prior figure disappears or changes by more than 15%. It is a review aid; it does not automatically confirm last year's values or claim to be a complete tax-return archive.

## Quick review path

For a feature walkthrough, follow one real user action from the feature page to its API route, server service and table. Read `docs/ARCHITECTURE.md` for the overall map, `docs/FEATURE_STATUS.md` for implementation limits, and `tests/` for locally checked behavior. A passing local test does not verify an external email provider, Groq account, MinIO instance or deployed environment.
