# Product context

FilerFrame is an AI-assisted tax-practice management prototype for Pakistan. Its users are independent tax lawyers, tax law firms, tax consultants and accounting/tax advisory firms. It brings together work that professionals currently manage through WhatsApp, email, spreadsheets and folders.

## Current stage

The current application is a self-hostable practice-management prototype. During signup, each owner selects Solo or Firm and names their workspace; both settings can be changed later. New workspaces start without client or case records. Older fictional seed records may remain in workspaces created before this cleanup.

New accounts create a solo-lawyer workspace; there is no Solo/Firm selector or practice-type conversion setting. All records are scoped by authenticated workspace membership on the server. Employee accounts, invitations and fine-grained permissions remain future work.
## Central workflow

1. Select or add a client and create a tax case.
2. Prepare a service-specific checklist and questionnaire; customize it as needed.
3. Create a document request with a deadline and issue its restricted link.
4. Share that link manually, typically through WhatsApp.
5. The client opens the separate portal without registering, answers questions and uploads documents.
6. The professional reads and reviews the documents, including AI-assisted extraction where supported.
7. Approved information supports subsequent financial work, tasks, follow-ups and reports. Some connections between these steps are still incomplete; see the feature inventory.
8. The professional records official actions completed externally, closes the case and retains history for later years.

Not all service types follow every step. An FBR notice can have its own evidence, drafting, approval and external-submission workflow.

## Product boundaries

- AI output requires a professional's review. It must not invent missing information or submit government forms.
- Wealth reconciliation is a simplified worksheet, not a verified implementation of any tax year's FBR rules.
- WhatsApp currently prepares messages for manual sending. Opening WhatsApp is not evidence of delivery.
- Client uploads must use a request-specific capability link, not a professional dashboard or an ordinary record ID.
- The software supports work around FBR systems; it does not perform official submissions.
- Store only information you are authorized to keep. Verify access controls, backups and deployment settings before uploading live client files.

## Future work, subject to validation

Potential production work includes employee accounts, role and membership enforcement, stronger portal and file safeguards, scheduling, WhatsApp Business integration, more capable AI workflows and commercial subscriptions where justified.

A marketplace is explicitly outside the current scope. The supplied introduction ended during the payments decision; no payment behavior was inferred or implemented.

The original live prototype is at <https://evasive-tax-flow-pro.base44.app/>. Repository inspection does not prove that its current deployed version matches this checkout or the migrated local code.
