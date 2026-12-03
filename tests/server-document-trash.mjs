import test from "node:test";
import assert from "node:assert/strict";
import { store } from "../src/lib/server/store.ts";
import {
  documentTable,
  docRequestTable,
  taxCaseTable,
  activityLogTable,
  userTable,
} from "../src/lib/server/schema.ts";
import {
  moveDocumentToTrash,
  permanentlyDeleteTrashedDocument,
  restoreDocument,
} from "../src/lib/server/document-trash.ts";

function createMemoryTransaction() {
  const document = {
    id: "document-a",
    workspace_id: "workspace-a",
    name: "salary.pdf",
    client_id: "client-a",
    client_name: "Client A",
    case_id: "case-a",
    request_id: "request-a",
    checklist_label: "Salary certificate",
    file_uri: "private-object-a",
    deleted_at: null,
    deleted_by: null,
  };
  const request = {
    id: "request-a",
    workspace_id: "workspace-a",
    status: "Submitted",
    items: [{ label: "Salary certificate", status: "Received", note: "" }],
  };
  const caseRecord = {
    id: "case-a",
    workspace_id: "workspace-a",
    checklist: [{ kind: "document", label: "Salary certificate", status: "Received" }],
    progress: 100,
  };
  const activity = [];
  const transaction = {
    async selectOne(table, { where }) {
      if (table === documentTable) return document.id === where.id ? { ...document } : null;
      if (table === docRequestTable) return request.id === where.id ? { ...request } : null;
      if (table === taxCaseTable) return caseRecord.id === where.id ? { ...caseRecord } : null;
      if (table === userTable) return { name: "Reviewer", email: "reviewer@example.com" };
      return null;
    },
    async updateRows(table, where, values) {
      const row =
        table === documentTable
          ? document
          : table === docRequestTable
            ? request
            : table === taxCaseTable
              ? caseRecord
              : null;
      if (!row || row.id !== where.id) return { count: 0 };
      Object.assign(row, values);
      return { count: 1 };
    },
    async deleteRows(table, where) {
      if (table !== documentTable || document.id !== where.id || !document.deleted_at) return { count: 0 };
      document.permanently_deleted = true;
      return { count: 1 };
    },
    async insertOne(table, values) {
      if (table === activityLogTable) activity.push(values);
      return values;
    },
  };
  return { document, request, caseRecord, activity, transaction };
}

async function withMemoryTransaction(memory, callback) {
  const original = store.transaction;
  store.transaction = (run) => run(memory.transaction);
  try {
    await callback();
  } finally {
    store.transaction = original;
  }
}

test("trashing a portal document keeps its file, requests a replacement and logs the action", async () => {
  const memory = createMemoryTransaction();
  await withMemoryTransaction(memory, async () => {
    const result = await moveDocumentToTrash("workspace-a", "user-a", "document-a");
    assert.equal(result.success, true);
  });

  assert.ok(memory.document.deleted_at instanceof Date);
  assert.equal(memory.document.deleted_by, "user-a");
  assert.equal(memory.document.file_uri, "private-object-a");
  assert.equal(memory.request.items[0].status, "Replacement Required");
  assert.equal(memory.request.status, "Partially Submitted");
  assert.equal(memory.request.items[0].trash_document_id, "document-a");
  assert.equal(memory.caseRecord.checklist[0].status, "Requested");
  assert.equal(memory.caseRecord.progress, 0);
  assert.equal(memory.activity[0].action, "Document moved to Trash");
});

test("restoring the same trashed portal document returns its request item to Received", async () => {
  const memory = createMemoryTransaction();
  memory.document.deleted_at = new Date();
  memory.document.deleted_by = "user-a";
  memory.request.items = [
    {
      label: "Salary certificate",
      status: "Replacement Required",
      note: "The practice needs a fresh copy.",
      trash_document_id: "document-a",
    },
  ];

  await withMemoryTransaction(memory, async () => {
    await restoreDocument("workspace-a", "user-a", "document-a");
  });

  assert.equal(memory.document.deleted_at, null);
  assert.equal(memory.document.deleted_by, null);
  assert.equal(memory.request.items[0].status, "Received");
  assert.equal(memory.request.status, "Submitted");
  assert.equal("trash_document_id" in memory.request.items[0], false);
  assert.equal(memory.caseRecord.checklist[0].status, "Received");
  assert.equal(memory.caseRecord.progress, 100);
  assert.equal(memory.activity[0].action, "Document restored from Trash");
});

test("permanent deletion removes a trashed file and clears its request recovery pointer", async () => {
  const memory = createMemoryTransaction();
  memory.document.deleted_at = new Date();
  memory.request.items = [
    {
      label: "Salary certificate",
      status: "Replacement Required",
      trash_document_id: "document-a",
    },
  ];
  const originals = {
    selectOne: store.selectOne,
    selectMany: store.selectMany,
    countRows: store.countRows,
    transaction: store.transaction,
  };
  let removedFile = null;
  store.selectOne = async (table, { where }) =>
    table === documentTable && where.deleted_at ? { ...memory.document } : null;
  store.selectMany = async (table) => (table === documentTable ? [{ ...memory.document }] : []);
  store.countRows = async () => 1;
  store.transaction = (run) => run(memory.transaction);
  try {
    const result = await permanentlyDeleteTrashedDocument(
      "workspace-a",
      "user-a",
      "document-a",
      async (workspaceId, fileId, options) => {
        removedFile = { workspaceId, fileId, options };
      },
    );
    assert.equal(result.success, true);
  } finally {
    Object.assign(store, originals);
  }

  assert.deepEqual(removedFile, {
    workspaceId: "workspace-a",
    fileId: "private-object-a",
    options: { strict: true },
  });
  assert.equal(memory.document.permanently_deleted, true);
  assert.equal(memory.request.items[0].status, "Replacement Required");
  assert.equal("trash_document_id" in memory.request.items[0], false);
  assert.equal(memory.activity.at(-1).action, "Document permanently deleted");
});
