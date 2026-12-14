import { entityFields, entityRequired } from "@/lib/server/entity-fields.generated";
import { resourceTables, modelTables } from "@/lib/server/schema";
import { store } from "@/lib/server/store";

const resourceModels = {
  clients: "Client",
  cases: "TaxCase",
  tasks: "Task",
  requests: "DocRequest",
  documents: "Document",
  notices: "FbrNotice",
  deadlines: "Deadline",
  messages: "CommunicationLog",
  reminderLogs: "ReminderLog",
  reconciliations: "Reconciliation",
  financials: "FinancialRecord",
  activity: "ActivityLog",
  firm: "FirmSettings",
  links: "ClientLink",
  portalAccessLogs: "PortalAccessLog",
} as const;

const references: Record<string, Record<string, string>> = {
  ActivityLog: { client_id: "Client", case_id: "TaxCase" },
  ClientLink: { client_id: "Client", case_id: "TaxCase", request_id: "DocRequest" },
  CommunicationLog: { client_id: "Client", case_id: "TaxCase" },
  Deadline: { client_id: "Client", case_id: "TaxCase" },
  DocRequest: { client_id: "Client", case_id: "TaxCase" },
  Document: {
    client_id: "Client",
    case_id: "TaxCase",
    request_id: "DocRequest",
    file_uri: "StoredFile",
  },
  FbrNotice: { client_id: "Client", case_id: "TaxCase" },
  FinancialRecord: { client_id: "Client" },
  PortalAccessLog: { request_id: "DocRequest" },
  Reconciliation: { client_id: "Client", case_id: "TaxCase" },
  ReminderLog: { client_id: "Client", case_id: "TaxCase", request_id: "DocRequest" },
  Task: { client_id: "Client", case_id: "TaxCase" },
  TaxCase: { client_id: "Client" },
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function modelFor(resource: string) {
  const table = resourceTables[resource as keyof typeof resourceTables];
  if (!table) throw new ApiError("Unknown resource", 404);
  const modelName = Object.keys(modelTables).find(
    (name) => modelTables[name as keyof typeof modelTables] === table,
  );
  if (!modelName) throw new ApiError("Resource is unavailable", 404);
  const fields = (entityFields as Record<string, Record<string, string>>)[modelName];
  if (!fields) throw new ApiError("Resource is unavailable", 404);
  return {
    modelName,
    fields,
    requiredFields: (entityRequired as Record<string, readonly string[]>)[modelName],
    table,
  };
}

function normalizeValue(fieldType: string, value: unknown) {
  if (value === null || value === undefined) return value;
  if (fieldType === "DateTime") {
    const date = new Date(String(value));
    if (!Number.isFinite(date.getTime())) throw new ApiError("Invalid date value", 400);
    return date;
  }
  if (fieldType === "String" && (typeof value !== "string" || value.length > 100_000))
    throw new ApiError("Invalid text value", 400);
  if (fieldType === "Float" && (typeof value !== "number" || !Number.isFinite(value)))
    throw new ApiError("Invalid numeric value", 400);
  if (fieldType === "Boolean" && typeof value !== "boolean") throw new ApiError("Invalid boolean value", 400);
  if (fieldType === "Json" && typeof value !== "object") throw new ApiError("Invalid structured value", 400);
  return value;
}

function sanitizeRecord(
  resource: string,
  input: unknown,
  fields: Record<string, string>,
  requiredFields: readonly string[],
  creating: boolean,
) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new ApiError("Expected a record object", 400);
  const output: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(input)) {
    if (["id", "workspace_id", "created_date", "updated_date"].includes(name)) continue;
    const type = fields[name];
    if (!type) throw new ApiError(`Unknown field: ${name}`, 400);
    if (
      value === "" &&
      ((references[resourceModels[resource as keyof typeof resourceModels]] || {})[name] ||
        type === "DateTime")
    ) {
      output[name] = null;
      continue;
    }
    output[name] = normalizeValue(type, value);
  }
  if (creating) {
    for (const name of requiredFields) {
      if (output[name] === undefined || output[name] === null || output[name] === "")
        throw new ApiError(`Missing required field: ${name}`, 400);
    }
  }

  if (resource === "financials") {
    if (output.tax_year !== undefined) {
      const year = String(output.tax_year).trim();
      if (!/^\d{4}$/.test(year) || Number(year) < 1900)
        throw new ApiError("Enter a valid four-digit tax year, for example 2025.", 400);
      output.tax_year = year;
    }

    const textLimits: Record<string, number> = {
      category: 80,
      label: 120,
      source: 240,
      detail: 1000,
    };
    for (const [name, maxLength] of Object.entries(textLimits)) {
      if (output[name] === undefined || output[name] === null) continue;
      if (typeof output[name] !== "string") throw new ApiError(`Invalid ${name}`, 400);
      const value = output[name].trim();
      if (value.length > maxLength) throw new ApiError(`${name} is too long`, 400);
      output[name] = value;
    }

    if (creating) {
      for (const name of ["category", "label", "source"]) {
        if (!output[name]) throw new ApiError(`Enter a ${name} for this financial record.`, 400);
      }
      if (output.amount === undefined || output.amount === null)
        throw new ApiError("Enter an amount for this financial record.", 400);
    }
  }

  return output;
}

async function assertSameWorkspaceReferences(
  modelName: string,
  data: Record<string, unknown>,
  workspaceId: string,
) {
  const relations = references[modelName] || {};
  for (const [field, targetName] of Object.entries(relations)) {
    const value = data[field];
    if (!value) continue;
    const target = modelTables[targetName as keyof typeof modelTables];
    const found = await store.selectOne(target, {
      where: { id: value, workspace_id: workspaceId },
      select: { id: true },
    });
    if (!found)
      throw new ApiError(
        "The selected client, case, or related record could not be found in this practice. Refresh and choose it again.",
        400,
      );
  }
}

function safeResponse(resource: string, record: Record<string, unknown>) {
  const result = { ...record };
  if (resource === "links") {
    delete result.token;
    delete result.token_hash;
  }
  if (resource === "portalAccessLogs") delete result.token_hash;
  if (resource === "messages") delete result.reverses_id;
  if (resource === "reminderLogs") {
    delete result.communication_log_id;
    delete result.reverses_id;
  }
  if (resource === "documents") {
    result.has_file = !!record.file_uri || !!record.file_url;
    delete result.file_uri;
    delete result.file_url;
    delete result.deleted_at;
    delete result.deleted_by;
  }
  return result;
}

export async function listRecords(resource: string, workspaceId: string, query: unknown, options: unknown) {
  const { fields, table } = modelFor(resource);
  if (!query || typeof query !== "object" || Array.isArray(query)) throw new ApiError("Invalid filter", 400);
  const where: Record<string, unknown> = { workspace_id: workspaceId };
  for (const [name, value] of Object.entries(query)) {
    if (["workspace_id", "id"].includes(name)) continue;
    const type = fields[name];
    if (!type) throw new ApiError(`Unknown filter: ${name}`, 400);
    where[name] = normalizeValue(type, value);
  }
  if (resource === "documents") where.deleted_at = null;

  const safeOptions = options && typeof options === "object" ? (options as Record<string, unknown>) : {};
  const sort = typeof safeOptions.sort === "string" ? safeOptions.sort : "-created_date";
  const descending = sort.startsWith("-");
  const sortField = descending ? sort.slice(1) : sort;
  if (!fields[sortField]) throw new ApiError("Invalid sort field", 400);
  const requestedLimit = Number(safeOptions.limit ?? 400);
  const take = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(500, Math.floor(requestedLimit))) : 400;
  const records = await store.selectMany(table, {
    where,
    orderBy: { [sortField]: descending ? "desc" : "asc" },
    take,
  });
  return records.map((record: Record<string, unknown>) => safeResponse(resource, record));
}

export async function getRecord(resource: string, workspaceId: string, id: string) {
  const { table } = modelFor(resource);
  const where: Record<string, unknown> = { id, workspace_id: workspaceId };
  if (resource === "documents") where.deleted_at = null;
  const record = await store.selectOne(table, { where });
  if (!record) throw new ApiError("Record not found", 404);
  return safeResponse(resource, record);
}

export async function createRecord(resource: string, workspaceId: string, input: unknown) {
  const { modelName, fields, requiredFields, table } = modelFor(resource);
  const data = sanitizeRecord(resource, input, fields, requiredFields, true);
  await assertSameWorkspaceReferences(modelName, data, workspaceId);
  return safeResponse(resource, await store.insertOne(table, { ...data, workspace_id: workspaceId }));
}

export async function updateRecord(resource: string, workspaceId: string, id: string, input: unknown) {
  const { modelName, fields, requiredFields, table } = modelFor(resource);
  const data = sanitizeRecord(resource, input, fields, requiredFields, false);
  await assertSameWorkspaceReferences(modelName, data, workspaceId);
  const where: Record<string, unknown> = { id, workspace_id: workspaceId };
  if (resource === "documents") where.deleted_at = null;
  const result = await store.updateRows(table, where, data);
  if (!result.count) throw new ApiError("Record not found", 404);
  return getRecord(resource, workspaceId, id);
}

export async function deleteRecord(resource: string, workspaceId: string, id: string) {
  void resource;
  void workspaceId;
  void id;
  throw new ApiError(
    "Permanent deletion is disabled. Use the record's archive or trash option instead.",
    405,
  );
}
