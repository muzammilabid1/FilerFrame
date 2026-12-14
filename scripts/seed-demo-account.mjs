import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { hash } from "bcryptjs";
import { config } from "dotenv";
import pg from "pg";

config({ path: resolve(process.cwd(), ".env.local") });

const demoEmail = "lawyer.demo@example.com";
const demoPassword = process.env.DEMO_ACCOUNT_PASSWORD;
const connectionString = process.env.DATABASE_URL;
const demoWorkspaceName = "FilerFrame Demo Practice (Fictional)";

if (!process.argv.includes("--confirm-neon-demo")) {
  throw new Error("Pass --confirm-neon-demo to confirm creating the public demo account in Neon.");
}
if (!demoPassword || demoPassword.length < 8 || demoPassword.length > 128) {
  throw new Error("Set DEMO_ACCOUNT_PASSWORD to the demo password (8–128 characters) for this command.");
}
if (!connectionString) throw new Error("DATABASE_URL is not configured.");

const databaseUrl = new URL(connectionString);
if (!databaseUrl.hostname.endsWith(".neon.tech") || databaseUrl.pathname !== "/neondb") {
  throw new Error("Refusing to seed: DATABASE_URL must point to the Neon 'neondb' database.");
}

const pool = new pg.Pool({ connectionString, max: 1 });

try {
  const existing = await pool.query(
    `select w."name" as workspace_name
     from "User" u
     left join "WorkspaceMember" wm on wm."user_id" = u."id"
     left join "Workspace" w on w."id" = wm."workspace_id"
     where u."email" = $1
     limit 1`,
    [demoEmail],
  );

  if (existing.rowCount) {
    if (existing.rows[0].workspace_name === demoWorkspaceName) {
      console.log("The dedicated demo account and workspace already exist; no changes were made.");
    } else {
      throw new Error("That email already belongs to another account. No account or data was changed.");
    }
  } else {
    const ids = Object.fromEntries(
      [
        "user",
        "workspace",
        "settings",
        "client",
        "openCase",
        "completedCase",
        "taskInProgress",
        "taskTodo",
        "deadline",
        "request",
        "notice",
        "confirmedRecord",
        "unconfirmedRecord",
        "reconciliation",
        "activityClient",
        "activityCase",
      ].map((key) => [key, randomUUID()]),
    );
    const clientName = "Amina Sample (Fictional)";
    const caseTitle = "Income tax return — 2026";
    const db = await pool.connect();

    try {
      await db.query("begin");
      await db.query(
        `insert into "User" ("id", "email", "name", "password_hash", "email_verified", "updated_date")
         values ($1, $2, 'Demo Lawyer', $3, now(), now())`,
        [ids.user, demoEmail, await hash(demoPassword, 12)],
      );
      await db.query(`insert into "Workspace" ("id", "name", "updated_date") values ($1, $2, now())`, [
        ids.workspace,
        demoWorkspaceName,
      ]);
      await db.query(
        `insert into "WorkspaceMember" ("id", "user_id", "workspace_id", "role")
         values ($1, $2, $3, 'owner')`,
        [randomUUID(), ids.user, ids.workspace],
      );
      await db.query(
        `insert into "FirmSettings" ("id", "workspace_id", "firm_name", "tagline", "default_tax_year", "updated_date")
         values ($1, $2, 'FilerFrame Demo Practice', 'Fictional sample workspace', '2026', now())`,
        [ids.settings, ids.workspace],
      );
      await db.query(
        `insert into "Client" ("id", "workspace_id", "name", "client_type", "city", "status", "notes", "tags", "date_added", "updated_date")
         values ($1, $2, $3, 'Individual', 'Sample City', 'Active',
           'DEMO ONLY: all information and figures in this workspace are fictional.',
           '["DEMO", "FICTIONAL"]'::jsonb, current_date, now())`,
        [ids.client, ids.workspace, clientName],
      );
      await db.query(
        `insert into "TaxCase" ("id", "workspace_id", "client_id", "client_name", "title", "service_type", "tax_year", "priority", "start_date", "due_date", "status", "description", "progress", "updated_date")
         values
         ($1, $3, $4, $5, $6, 'Income Tax Return', '2026', 'High', current_date, current_date + 14, 'In Progress', 'Fictional sample case for testing the case workflow.', 55, now()),
         ($2, $3, $4, $5, 'Completed sample return — 2025', 'Income Tax Return', '2025', 'Medium', current_date - 45, current_date - 10, 'Completed', 'Fictional completed case for history and report screens.', 100, now())`,
        [ids.openCase, ids.completedCase, ids.workspace, ids.client, clientName, caseTitle],
      );
      await db.query(
        `insert into "Task" ("id", "workspace_id", "title", "description", "client_id", "client_name", "case_id", "case_title", "priority", "due_date", "status", "updated_date")
         values
         ($1, $3, 'Review sample salary figures', 'Fictional demo task; safe to edit or complete.', $4, $5, $6, $7, 'High', current_date + 5, 'In Progress', now()),
         ($2, $3, 'Prepare sample return checklist', 'Fictional demo task for the task board.', $4, $5, $6, $7, 'Medium', current_date + 9, 'To Do', now())`,
        [ids.taskInProgress, ids.taskTodo, ids.workspace, ids.client, clientName, ids.openCase, caseTitle],
      );
      await db.query(
        `insert into "Deadline" ("id", "workspace_id", "title", "category", "date", "client_id", "client_name", "case_id", "case_title", "kind", "notes", "reminder", "updated_date")
         values ($1, $2, 'Sample return review', 'Tax Filing', current_date + 7, $3, $4, $5, $6, 'Client specific', 'Fictional demo deadline.', true, now())`,
        [ids.deadline, ids.workspace, ids.client, clientName, ids.openCase, caseTitle],
      );
      await db.query(
        `insert into "DocRequest" ("id", "workspace_id", "title", "client_id", "client_name", "case_id", "case_title", "message", "requested_date", "due_date", "status", "items", "questions", "updated_date")
         values ($1, $2, 'Sample salary documents', $3, $4, $5, $6, 'Fictional request for testing the document request workflow.', current_date, current_date + 7, 'Partially Submitted', $7::jsonb, '[]'::jsonb, now())`,
        [
          ids.request,
          ids.workspace,
          ids.client,
          clientName,
          ids.openCase,
          caseTitle,
          JSON.stringify([
            { label: "Salary certificate", status: "Received" },
            { label: "Bank statement", status: "Requested" },
          ]),
        ],
      );
      await db.query(
        `insert into "FbrNotice" ("id", "workspace_id", "client_id", "client_name", "case_id", "notice_type", "reference", "authority", "tax_year", "issue_date", "response_deadline", "status", "summary", "supporting_docs", "updated_date")
         values ($1, $2, $3, $4, $5, 'Information Request', 'DEMO-2026-001', 'FBR (fictional sample)', '2026', current_date - 2, current_date + 12, 'New', 'Fictional notice for exploring notice tracking. Not an official FBR notice.', '[]'::jsonb, now())`,
        [ids.notice, ids.workspace, ids.client, clientName, ids.openCase],
      );
      await db.query(
        `insert into "FinancialRecord" ("id", "workspace_id", "client_id", "client_name", "tax_year", "category", "label", "amount", "detail", "confirmed", "source", "updated_date")
         values
         ($1, $3, $4, $5, '2026', 'Income', 'Sample salary income', 2760000, 'Fictional PKR amount for demo use.', true, 'Demo fictional seed', now()),
         ($2, $3, $4, $5, '2026', 'Tax', 'Sample tax withheld', 275300, 'Fictional PKR amount for demo use.', false, 'Demo fictional seed', now())`,
        [ids.confirmedRecord, ids.unconfirmedRecord, ids.workspace, ids.client, clientName],
      );
      await db.query(
        `insert into "Reconciliation" ("id", "workspace_id", "client_id", "client_name", "case_id", "tax_year", "opening_assets", "opening_liabilities", "closing_assets", "closing_liabilities", "reported_income", "personal_expenses", "adjustments", "explanation", "status", "updated_date")
         values ($1, $2, $3, $4, $5, '2026', 4200000, 1000000, 5000000, 800000, 2760000, 500000, '[]'::jsonb, 'Fictional reconciliation worksheet for demo testing.', 'Draft', now())`,
        [ids.reconciliation, ids.workspace, ids.client, clientName, ids.openCase],
      );
      await db.query(
        `insert into "ActivityLog" ("id", "workspace_id", "actor", "action", "detail", "entity_type", "entity_id", "client_id", "client_name", "case_id", "occurred_at", "updated_date")
         values
         ($1, $3, 'Demo Lawyer', 'Demo workspace created', 'Fictional sample data for product testing.', 'client', $4, $4, $5, $6, now(), now()),
         ($2, $3, 'Demo Lawyer', 'Sample case created', 'Fictional income tax return case.', 'case', $6, $4, $5, $6, now(), now())`,
        [ids.activityClient, ids.activityCase, ids.workspace, ids.client, clientName, ids.openCase],
      );
      await db.query("commit");
      console.log("Created the verified demo account and isolated fictional workspace in Neon.");
      console.log(
        "Seeded a client, cases, tasks, deadline, document request, notice, financial records, reconciliation, and activity.",
      );
      console.log("No real email, OTP, portal link, document file, or external message was created.");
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
