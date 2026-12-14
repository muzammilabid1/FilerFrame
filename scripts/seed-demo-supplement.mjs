import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { config } from "dotenv";
import pg from "pg";

config({ path: resolve(process.cwd(), ".env.local") });

const demoEmail = "lawyer.demo@example.com";
const demoWorkspace = "FilerFrame Demo Practice (Fictional)";
const clientMarker = "DEMO ONLY: Fictional supplemental sample client.";
const apply = process.argv.includes("--apply");

if (!apply && !process.argv.includes("--dry-run")) {
  throw new Error("Choose --dry-run to preview, or --apply --confirm-neon-demo to add demo records.");
}
if (apply && !process.argv.includes("--confirm-neon-demo")) {
  throw new Error("Pass --confirm-neon-demo to confirm adding fictional records to Neon.");
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not configured.");
const databaseUrl = new URL(connectionString);
if (!databaseUrl.hostname.endsWith(".neon.tech") || databaseUrl.pathname !== "/neondb") {
  throw new Error("Refusing to seed: DATABASE_URL must point to the Neon 'neondb' database.");
}

const pool = new pg.Pool({ connectionString, max: 1 });
const counts = { added: 0, alreadyPresent: 0 };

async function ensureRow(db, label, selectSql, selectValues, insertSql, insertValues) {
  const existing = await db.query(selectSql, selectValues);
  if (existing.rowCount > 1) throw new Error(`Multiple matching demo ${label} records found.`);
  if (existing.rowCount === 1) {
    counts.alreadyPresent += 1;
    return existing.rows[0].id;
  }
  const inserted = await db.query(insertSql, insertValues);
  counts.added += 1;
  return inserted.rows[0].id;
}

try {
  const workspaceResult = await pool.query(
    `select w."id" from "User" u
     join "WorkspaceMember" wm on wm."user_id" = u."id" and wm."role" = 'owner'
     join "Workspace" w on w."id" = wm."workspace_id"
     where u."email" = $1 and w."name" = $2`,
    [demoEmail, demoWorkspace],
  );
  if (workspaceResult.rowCount !== 1) {
    throw new Error("Could not confirm the dedicated demo account and workspace. No records were changed.");
  }
  const workspaceId = workspaceResult.rows[0].id;

  if (!apply) {
    console.log(`Verified target: ${demoWorkspace} for ${demoEmail}.`);
    console.log(
      "Plan: add up to 2 clients, 2 cases, 3 tasks, 2 requests, 2 deadlines, 2 financial records, 1 notice, 1 worksheet, and 4 activity entries.",
    );
    console.log("Dry run only: no records were added or changed.");
  } else {
    const collision = await pool.query(
      `select "name", "notes" from "Client"
       where "workspace_id" = $1 and "name" = any($2::text[])`,
      [workspaceId, ["Bilal Sample (Fictional)", "Noor Sample (Fictional)"]],
    );
    for (const row of collision.rows) {
      if (row.notes !== clientMarker) {
        throw new Error(
          `A client named ${row.name} already exists without the demo marker. No records were changed.`,
        );
      }
    }

    const db = await pool.connect();
    try {
      await db.query("begin");

      const clients = [
        { name: "Bilal Sample (Fictional)", profession: "Business owner", status: "Active" },
        { name: "Noor Sample (Fictional)", profession: "Consultant", status: "Onboarding" },
      ];
      const clientIds = {};
      for (const client of clients) {
        clientIds[client.name] = await ensureRow(
          db,
          "client",
          `select "id" from "Client" where "workspace_id" = $1 and "name" = $2 and "notes" = $3`,
          [workspaceId, client.name, clientMarker],
          `insert into "Client" ("id", "workspace_id", "name", "client_type", "profession", "city", "status", "notes", "tags", "date_added", "updated_date")
           values ($1, $2, $3, 'Individual', $4, 'Sample City', $5, $6, $7::jsonb, current_date, now()) returning "id"`,
          [
            randomUUID(),
            workspaceId,
            client.name,
            client.profession,
            client.status,
            clientMarker,
            JSON.stringify(["DEMO", "FICTIONAL"]),
          ],
        );
      }

      const cases = [
        {
          client: clients[0],
          title: "Business income return — 2026",
          service: "Income Tax Return Preparation",
          status: "Waiting for Client",
          priority: "High",
          progress: 35,
          days: 18,
          description: "Fictional demo case showing a client document-waiting workflow.",
        },
        {
          client: clients[1],
          title: "NTN registration assistance — 2026",
          service: "NTN Registration Assistance",
          status: "Information Requested",
          priority: "Medium",
          progress: 20,
          days: 12,
          description: "Fictional demo case showing an information-request workflow.",
        },
      ];
      const caseIds = {};
      for (const item of cases) {
        const clientId = clientIds[item.client.name];
        caseIds[item.title] = await ensureRow(
          db,
          "case",
          `select "id" from "TaxCase" where "workspace_id" = $1 and "client_id" = $2 and "title" = $3`,
          [workspaceId, clientId, item.title],
          `insert into "TaxCase" ("id", "workspace_id", "client_id", "client_name", "title", "service_type", "tax_year", "priority", "start_date", "due_date", "status", "description", "progress", "updated_date")
           values ($1, $2, $3, $4, $5, $6, '2026', $7, current_date, current_date + $8::int, $9, $10, $11, now()) returning "id"`,
          [
            randomUUID(),
            workspaceId,
            clientId,
            item.client.name,
            item.title,
            item.service,
            item.priority,
            item.days,
            item.status,
            item.description,
            item.progress,
          ],
        );
      }

      const tasks = [
        {
          title: "Review Bilal's business records",
          client: clients[0],
          case: cases[0],
          status: "To Do",
          days: 4,
        },
        {
          title: "Prepare Noor's registration details",
          client: clients[1],
          case: cases[1],
          status: "In Progress",
          days: 3,
        },
        {
          title: "Check Bilal's return figures",
          client: clients[0],
          case: cases[0],
          status: "Review",
          days: 8,
        },
      ];
      for (const task of tasks) {
        const clientId = clientIds[task.client.name];
        const caseId = caseIds[task.case.title];
        await ensureRow(
          db,
          "task",
          `select "id" from "Task" where "workspace_id" = $1 and "client_id" = $2 and "title" = $3`,
          [workspaceId, clientId, task.title],
          `insert into "Task" ("id", "workspace_id", "title", "description", "client_id", "client_name", "case_id", "case_title", "priority", "due_date", "status", "updated_date")
           values ($1, $2, $3, 'Fictional demo task; safe to edit or complete.', $4, $5, $6, $7, 'Medium', current_date + $8::int, $9, now()) returning "id"`,
          [
            randomUUID(),
            workspaceId,
            task.title,
            clientId,
            task.client.name,
            caseId,
            task.case.title,
            task.days,
            task.status,
          ],
        );
      }

      const requests = [
        {
          title: "Business income documents",
          client: clients[0],
          case: cases[0],
          labels: ["Sales summary", "Business bank statement", "Expense records"],
        },
        {
          title: "NTN registration information",
          client: clients[1],
          case: cases[1],
          labels: ["CNIC copy", "Mobile number confirmation"],
        },
      ];
      for (const request of requests) {
        const clientId = clientIds[request.client.name];
        const caseId = caseIds[request.case.title];
        await ensureRow(
          db,
          "document request",
          `select "id" from "DocRequest" where "workspace_id" = $1 and "client_id" = $2 and "title" = $3`,
          [workspaceId, clientId, request.title],
          `insert into "DocRequest" ("id", "workspace_id", "title", "client_id", "client_name", "case_id", "case_title", "message", "requested_date", "due_date", "status", "items", "questions", "updated_date")
           values ($1, $2, $3, $4, $5, $6, $7, 'Fictional sample request for exploring the document workflow.', current_date, current_date + 7, 'Sent', $8::jsonb, '[]'::jsonb, now()) returning "id"`,
          [
            randomUUID(),
            workspaceId,
            request.title,
            clientId,
            request.client.name,
            caseId,
            request.case.title,
            JSON.stringify(request.labels.map((label) => ({ label, status: "Requested", required: true }))),
          ],
        );
      }

      const deadlines = [
        { title: "Business records due date", client: clients[0], case: cases[0], days: 7 },
        { title: "Review NTN registration documents", client: clients[1], case: cases[1], days: 10 },
      ];
      for (const deadline of deadlines) {
        const clientId = clientIds[deadline.client.name];
        const caseId = caseIds[deadline.case.title];
        await ensureRow(
          db,
          "deadline",
          `select "id" from "Deadline" where "workspace_id" = $1 and "client_id" = $2 and "title" = $3`,
          [workspaceId, clientId, deadline.title],
          `insert into "Deadline" ("id", "workspace_id", "title", "category", "date", "client_id", "client_name", "case_id", "case_title", "kind", "notes", "reminder", "updated_date")
           values ($1, $2, $3, 'Tax Filing', current_date + $4::int, $5, $6, $7, $8, 'Client specific', 'Fictional demo deadline.', true, now()) returning "id"`,
          [
            randomUUID(),
            workspaceId,
            deadline.title,
            deadline.days,
            clientId,
            deadline.client.name,
            caseId,
            deadline.case.title,
          ],
        );
      }

      for (const record of [
        {
          label: "Sample business income",
          category: "Income",
          amount: 3450000,
          confirmed: true,
          detail: "Fictional PKR amount for demonstration only.",
        },
        {
          label: "Sample tax withheld",
          category: "Tax",
          amount: 325000,
          confirmed: false,
          detail: "Fictional PKR amount awaiting lawyer review.",
        },
      ]) {
        const bilalId = clientIds[clients[0].name];
        await ensureRow(
          db,
          "financial record",
          `select "id" from "FinancialRecord" where "workspace_id" = $1 and "client_id" = $2 and "label" = $3 and "source" = 'Demo fictional supplement'`,
          [workspaceId, bilalId, record.label],
          `insert into "FinancialRecord" ("id", "workspace_id", "client_id", "client_name", "tax_year", "category", "label", "amount", "detail", "confirmed", "source", "updated_date")
           values ($1, $2, $3, 'Bilal Sample (Fictional)', '2026', $4, $5, $6, $7, $8, 'Demo fictional supplement', now()) returning "id"`,
          [
            randomUUID(),
            workspaceId,
            bilalId,
            record.category,
            record.label,
            record.amount,
            record.detail,
            record.confirmed,
          ],
        );
      }

      const bilalId = clientIds[clients[0].name];
      const bilalCaseId = caseIds[cases[0].title];
      await ensureRow(
        db,
        "FBR notice",
        `select "id" from "FbrNotice" where "workspace_id" = $1 and "reference" = 'DEMO-SUPPLEMENT-2026-001'`,
        [workspaceId],
        `insert into "FbrNotice" ("id", "workspace_id", "client_id", "client_name", "case_id", "notice_type", "reference", "authority", "tax_year", "issue_date", "response_deadline", "status", "summary", "supporting_docs", "updated_date")
         values ($1, $2, $3, 'Bilal Sample (Fictional)', $4, 'Information Request', 'DEMO-SUPPLEMENT-2026-001', 'FBR (fictional sample)', '2026', current_date - 1, current_date + 20, 'New', 'Fictional sample notice. Not an official FBR notice.', '[]'::jsonb, now()) returning "id"`,
        [randomUUID(), workspaceId, bilalId, bilalCaseId],
      );
      await ensureRow(
        db,
        "wealth reconciliation",
        `select "id" from "Reconciliation" where "workspace_id" = $1 and "client_id" = $2 and "case_id" = $3 and "tax_year" = '2026'`,
        [workspaceId, bilalId, bilalCaseId],
        `insert into "Reconciliation" ("id", "workspace_id", "client_id", "client_name", "case_id", "tax_year", "opening_assets", "opening_liabilities", "closing_assets", "closing_liabilities", "reported_income", "personal_expenses", "adjustments", "explanation", "status", "updated_date")
         values ($1, $2, $3, 'Bilal Sample (Fictional)', $4, '2026', 2800000, 500000, 4100000, 350000, 3450000, 420000, '[]'::jsonb, 'Fictional sample worksheet for exploring wealth reconciliation.', 'Draft', now()) returning "id"`,
        [randomUUID(), workspaceId, bilalId, bilalCaseId],
      );

      for (const [client, caseRecord, action, detail] of [
        [clients[0], cases[0], "Fictional demo client added", "Sample client for a multi-client demo."],
        [clients[0], cases[0], "Fictional demo case created", cases[0].title],
        [clients[1], cases[1], "Fictional demo client added", "Sample client for an onboarding workflow."],
        [clients[1], cases[1], "Fictional demo case created", cases[1].title],
      ]) {
        const clientId = clientIds[client.name];
        const caseId = caseIds[caseRecord.title];
        await ensureRow(
          db,
          "activity entry",
          `select "id" from "ActivityLog" where "workspace_id" = $1 and "client_id" = $2 and "action" = $3 and "detail" = $4`,
          [workspaceId, clientId, action, detail],
          `insert into "ActivityLog" ("id", "workspace_id", "actor", "action", "detail", "entity_type", "entity_id", "client_id", "client_name", "case_id", "occurred_at", "updated_date")
           values ($1, $2, 'Demo Lawyer', $3, $4, 'client', $5, $5, $6, $7, now(), now()) returning "id"`,
          [randomUUID(), workspaceId, action, detail, clientId, client.name, caseId],
        );
      }

      await db.query("commit");
      console.log(
        `Demo seeding complete: ${counts.added} records added; ${counts.alreadyPresent} were already present.`,
      );
      console.log(
        "All additions are fictional. No email, portal link, document file, or external message was created.",
      );
    } catch (error) {
      await db.query("rollback");
      throw error;
    } finally {
      db.release();
    }
  }
} finally {
  await pool.end();
}
