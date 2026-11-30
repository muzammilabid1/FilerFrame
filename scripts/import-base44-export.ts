import fs from "node:fs/promises";
import path from "node:path";
import { entityFields } from "@/lib/server/entity-fields.generated";
import { modelTables, workspaceTable } from "@/lib/server/schema";
import { closeDatabase } from "@/lib/server/database";
import { store } from "@/lib/server/store";

const args = new Map<string, string>();
for (let index = 2; index < process.argv.length; index += 1) {
  if (process.argv[index].startsWith("--") && process.argv[index + 1]) {
    args.set(process.argv[index].slice(2), process.argv[index + 1]);
  }
}

const source = path.resolve(args.get("source") || "base44-export");
const workspaceId = args.get("workspace-id");
const apply = process.argv.includes("--apply");
if (!workspaceId) {
  console.error("Usage: npm run import:base44 -- --source <export-folder> --workspace-id <id> [--apply]");
  throw new Error("A workspace ID is required");
}
const targetWorkspaceId: string = workspaceId;

const order = [
  "DemoClient",
  "TaxCase",
  "DocRequest",
  "Document",
  "Task",
  "Deadline",
  "FbrNotice",
  "CommunicationLog",
  "FinancialRecord",
  "Reconciliation",
  "ClientLink",
  "PortalAccessLog",
  "ReminderLog",
  "ActivityLog",
  "FirmSettings",
] as const;

type EntityName = (typeof order)[number];
type ImportRow = Record<string, unknown> & { id: string; workspace_id: string };
function targetModelName(sourceName: EntityName) {
  return sourceName === "DemoClient" ? "Client" : sourceName;
}
function rowsFrom(value: unknown, modelName: string): unknown[] {
  const rows = Array.isArray(value)
    ? value
    : value && typeof value === "object"
      ? ((value as { items?: unknown; records?: unknown }).items ?? (value as { records?: unknown }).records)
      : undefined;
  if (!Array.isArray(rows))
    throw new Error(`${modelName}.json must contain an array, { items: [] }, or { records: [] }`);
  return rows;
}

function normalizeRow(row: unknown, modelName: EntityName, workspaceId: string): ImportRow {
  if (
    !row ||
    typeof row !== "object" ||
    Array.isArray(row) ||
    typeof (row as { id?: unknown }).id !== "string"
  )
    throw new Error(`${modelName} export records must be objects with string ids`);
  const fields = entityFields[targetModelName(modelName)] as Record<string, string>;
  const output: ImportRow = { id: (row as { id: string }).id, workspace_id: workspaceId };
  for (const [key, value] of Object.entries(row)) {
    if (["id", "workspace_id", "token", "file_uri", "file_url", "created_by", "updated_by"].includes(key))
      continue;
    const type = fields[key];
    if (!type || value === undefined) continue;
    if (type === "DateTime" && value !== null) {
      const date = new Date(String(value));
      if (!Number.isFinite(date.getTime())) throw new Error(`${modelName}.${key} contains an invalid date`);
      output[key] = date;
    } else {
      output[key] = value;
    }
  }
  return output;
}

async function main() {
  const workspace = await store.selectOne(workspaceTable, {
    where: { id: targetWorkspaceId },
    select: { id: true },
  });
  if (!workspace) throw new Error(`Workspace ${targetWorkspaceId} does not exist`);

  const imported: Array<{ modelName: EntityName; rows: ImportRow[] }> = [];
  for (const modelName of order) {
    const file = path.join(source, `${modelName}.json`);
    let contents: string;
    try {
      contents = await fs.readFile(file, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
      throw error;
    }
    const rows = rowsFrom(JSON.parse(contents), modelName).map((row) =>
      normalizeRow(row, modelName, targetWorkspaceId),
    );
    imported.push({ modelName, rows });
  }

  console.log(`${apply ? "Import" : "Dry run"} for workspace ${targetWorkspaceId}:`);
  for (const { modelName, rows } of imported) console.log(`  ${modelName}: ${rows.length} record(s)`);
  console.log(
    "Raw link tokens are discarded; imported links can only be used if they have an existing valid token hash.",
  );
  console.log(
    "File metadata is imported as-is; file binaries must be copied to the configured private storage separately.",
  );
  if (!apply) {
    console.log("No database changes made. Add --apply to perform the import.");
    return;
  }

  await store.transaction(async (tx) => {
    for (const { modelName, rows } of imported) {
      const table = modelTables[targetModelName(modelName)];
      for (let offset = 0; offset < rows.length; offset += 250) {
        await tx.insertMany(table, rows.slice(offset, offset + 250));
      }
    }
  });
  console.log("Import completed. Existing IDs were preserved and duplicate IDs were left unchanged.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Import failed");
    process.exitCode = 1;
  })
  .finally(() => closeDatabase());
