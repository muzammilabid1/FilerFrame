import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { config } from "dotenv";
import pg from "pg";

config({ path: resolve(process.cwd(), ".env.local") });

const connectionString = process.env.DATABASE_URL || "postgresql://localhost:5432/filerframe";
const databaseUrl = new URL(connectionString);
const localHosts = new Set(["localhost", "127.0.0.1", "::1", "::1/128"]);

if (!localHosts.has(databaseUrl.hostname)) {
  throw new Error("Refusing to seed: DATABASE_URL must point to a local PostgreSQL host.");
}

const marker = "Amina Sample (Fictional)";
const pool = new pg.Pool({ connectionString });

try {
  const dbCheck = await pool.query("select current_database() as name, inet_server_addr()::text as address");
  const databaseName = dbCheck.rows[0]?.name;
  const serverAddress = dbCheck.rows[0]?.address;
  if (databaseName !== "filerframe" || (serverAddress && !localHosts.has(serverAddress))) {
    throw new Error(
      `Refusing to seed: expected local database 'filerframe'; connected database is '${databaseName}' on '${serverAddress || "local socket"}'.`,
    );
  }

  const memberships = await pool.query(`
    select wm."workspace_id" as workspace_id, wm."role" as role,
      w."name" as workspace_name, u."name" as account_name
    from "WorkspaceMember" wm
    join "Workspace" w on w."id" = wm."workspace_id"
    join "User" u on u."id" = wm."user_id"
    order by wm."created_date" asc
  `);
  const selection = Number(process.argv[2]);
  let selectedMembership;
  if (memberships.rows.length === 1) {
    selectedMembership = memberships.rows[0];
  } else if (Number.isInteger(selection) && selection >= 1 && selection <= memberships.rows.length) {
    selectedMembership = memberships.rows[selection - 1];
  } else {
    const choices = memberships.rows
      .map((membership, index) => `${index + 1}) ${membership.account_name || "Unnamed account"} / ${membership.workspace_name}`)
      .join(" | ");
    throw new Error(
      `Choose the workspace you use in the app by number and rerun: ${choices}`,
    );
  }

  const workspaceId = selectedMembership.workspace_id;
  const existing = await pool.query(
    `select id from "Client" where "workspace_id" = $1 and name = $2 and notes like 'QA ONLY: fictional data.%'`,
    [workspaceId, marker],
  );
  let existingCount = existing.rowCount;
  if (existing.rowCount > 1) {
    const existingClientIds = existing.rows.map((row) => row.id);
    const attachments = await pool.query(
      `select
        (select count(*) from "Document" where "workspace_id" = $1 and "client_id" = any($2::text[])) as documents,
        (select count(*) from "ClientLink" where "workspace_id" = $1 and "client_id" = any($2::text[])) as links`,
      [workspaceId, existingClientIds],
    );
    if (Number(attachments.rows[0].documents) || Number(attachments.rows[0].links)) {
      throw new Error("Duplicate QA clients have documents or portal links attached; leaving all records untouched.");
    }

    const cleanup = await pool.connect();
    try {
      await cleanup.query("begin");
      await cleanup.query(
        `delete from "FinancialRecord" where "workspace_id" = $1 and "client_id" = any($2::text[]) and "source" = 'QA fictional seed'`,
        [workspaceId, existingClientIds],
      );
      await cleanup.query(
        `delete from "Task" where "workspace_id" = $1 and "client_id" = any($2::text[]) and "title" like 'QA:%'`,
        [workspaceId, existingClientIds],
      );
      await cleanup.query(
        `delete from "DocRequest" where "workspace_id" = $1 and "client_id" = any($2::text[]) and "title" like 'QA Request %'`,
        [workspaceId, existingClientIds],
      );
      await cleanup.query(
        `delete from "TaxCase" where "workspace_id" = $1 and "client_id" = any($2::text[]) and "title" like 'QA Case %'`,
        [workspaceId, existingClientIds],
      );
      await cleanup.query(
        `delete from "Client" where "workspace_id" = $1 and "id" = any($2::text[]) and notes like 'QA ONLY: fictional data.%'`,
        [workspaceId, existingClientIds],
      );
      await cleanup.query("commit");
    } catch (error) {
      await cleanup.query("rollback");
      throw error;
    } finally {
      cleanup.release();
    }
    existingCount = 0;
  }

  if (existingCount === 1) {
    console.log("Fictional QA records are already present in your local workspace; no duplicate data was added.");
    process.exitCode = 0;
  } else {
    const clientId = randomUUID();
    const caseOneId = randomUUID();
    const caseTwoId = randomUUID();
    const requestOneId = randomUUID();
    const requestTwoId = randomUUID();
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const taxYear = String(now.getUTCFullYear() - 1);
    const clientName = "Amina Sample (Fictional)";

    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query(
        `insert into "Client" ("id", "workspace_id", "name", "client_type", "city", "email", "phone", "whatsapp", "status", "notes", "tags", "date_added", "updated_date")
         values ($1, $2, $3, 'Individual', 'Fictional City', null, null, null, 'Active', 'QA ONLY: fictional data. Add your own email before testing portal verification.', $4::jsonb, $5::date, now())`,
        [clientId, workspaceId, clientName, JSON.stringify(["QA TEST DATA", "FICTIONAL"]), today],
      );

      await client.query(
        `insert into "TaxCase" ("id", "workspace_id", "client_id", "client_name", "title", "service_type", "tax_year", "priority", "start_date", "due_date", "status", "description", "progress", "updated_date")
         values
         ($1, $3, $4, $5, 'QA Case A - Salary Tax Return', 'Income Tax Return', $6, 'Medium', $7::date, $8::date, 'In Progress', 'Fictional QA case A for communication-flow testing.', 35, now()),
         ($2, $3, $4, $5, 'QA Case B - Business Tax Return', 'Income Tax Return', $6, 'High', $7::date, $9::date, 'In Progress', 'Fictional QA case B for checking case-specific reminders.', 20, now())`,
        [caseOneId, caseTwoId, workspaceId, clientId, clientName, taxYear, today, today, today],
      );

      await client.query(
        `insert into "DocRequest" ("id", "workspace_id", "title", "client_id", "client_name", "case_id", "case_title", "message", "requested_date", "due_date", "status", "items", "updated_date")
         values
         ($1, $3, 'QA Request A - Salary documents', $4, $5, $6, 'QA Case A - Salary Tax Return', 'Fictional QA request A.', $8::date, $9::date, 'Sent', $10::jsonb, now()),
         ($2, $3, 'QA Request B - Business documents', $4, $5, $7, 'QA Case B - Business Tax Return', 'Fictional QA request B.', $8::date, $9::date, 'Partially Submitted', $11::jsonb, now())`,
        [
          requestOneId,
          requestTwoId,
          workspaceId,
          clientId,
          clientName,
          caseOneId,
          caseTwoId,
          today,
          today,
          JSON.stringify([
            { label: "QA A: Salary certificate", status: "Requested" },
            { label: "QA A: ID copy", status: "Requested" },
          ]),
          JSON.stringify([
            { label: "QA B: Business ledger", status: "Replacement Required" },
            { label: "QA B: Bank statement", status: "Received" },
          ]),
        ],
      );

      await client.query(
        `insert into "FinancialRecord" ("id", "workspace_id", "client_id", "client_name", "tax_year", "category", "label", "amount", "detail", "confirmed", "source", "updated_date")
         values
         ($1, $3, $4, $5, $6, 'Income', 'QA: Confirmed sample salary', 1250000, 'Fictional test figure. Safe to use in local report checks.', true, 'QA fictional seed', now()),
         ($2, $3, $4, $5, $7, 'Income', 'QA: Unconfirmed sample salary', 1500000, 'Fictional test figure. Should stay out of reports until confirmed.', false, 'QA fictional seed', now())`,
        [randomUUID(), randomUUID(), workspaceId, clientId, clientName, taxYear, String(Number(taxYear) + 1)],
      );

      await client.query(
        `insert into "Task" ("id", "workspace_id", "title", "description", "client_id", "client_name", "case_id", "case_title", "priority", "due_date", "status", "updated_date")
         values ($1, $2, 'QA: Review fictional salary figures', 'Fictional QA task; safe to complete or archive.', $3, $4, $5, 'QA Case A - Salary Tax Return', 'Medium', $6::date, 'To Do', now())`,
        [randomUUID(), workspaceId, clientId, clientName, caseOneId, today],
      );

      await client.query("commit");
      console.log("Added fictional QA records to your local filerframe database:");
      console.log("- Client: Amina Sample (Fictional)");
      console.log("- Two cases with different document requests");
      console.log("- One confirmed and one unconfirmed financial figure");
      console.log("- One QA task");
      console.log("No uploaded file, email, portal link, or WhatsApp message was created.");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }
} finally {
  await pool.end();
}
