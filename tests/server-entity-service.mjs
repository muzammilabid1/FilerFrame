import test from "node:test";
import assert from "node:assert/strict";
import { store } from "../src/lib/server/store.ts";
import {
  ApiError,
  createRecord,
  deleteRecord,
  getRecord,
  listRecords,
  updateRecord,
} from "../src/lib/server/entity-service.ts";
import { readBoundedJson } from "../src/lib/server/http.ts";
import { validatePrivateFile } from "../src/lib/server/private-storage.ts";

test("bounded JSON parser accepts valid input and rejects oversized bodies", async () => {
  const result = await readBoundedJson(
    new Request("http://localhost/api", { method: "POST", body: JSON.stringify({ ok: true }) }),
  );
  assert.deepEqual(result, { ok: true });
  await assert.rejects(
    readBoundedJson(new Request("http://localhost/api", { method: "POST", body: "x".repeat(1024) }), 100),
    (error) => error instanceof ApiError && error.status === 413,
  );
});

test("private uploads require an allowed type and matching file signature", () => {
  validatePrivateFile("application/pdf", new TextEncoder().encode("%PDF-1.7 sample"));
  assert.throws(
    () => validatePrivateFile("image/png", new TextEncoder().encode("%PDF-1.7 sample")),
    (error) => error instanceof ApiError && error.status === 400,
  );
  assert.throws(
    () => validatePrivateFile("text/plain", new TextEncoder().encode("hello")),
    (error) => error instanceof ApiError && error.status === 415,
  );
});

async function withMock(method, replacement, callback) {
  const original = store[method];
  store[method] = replacement;
  try {
    await callback();
  } finally {
    store[method] = original;
  }
}

test("collection filters are always scoped to the signed-in workspace", async () => {
  let received;
  await withMock(
    "selectMany",
    async (_table, options) => {
      received = options;
      return [];
    },
    async () => {
      await listRecords("clients", "workspace-a", { name: "Client", workspace_id: "workspace-b" }, {});
    },
  );

  assert.deepEqual(received.where, { workspace_id: "workspace-a", name: "Client" });
});

test("AI document listing includes uploaded files and exposes only a file-present flag", async () => {
  const document = {
    id: "document-a",
    workspace_id: "workspace-a",
    name: "sample.pdf",
    extraction_status: "Not analyzed",
    file_uri: "private-file-a",
    file_url: null,
  };
  let received;
  await withMock(
    "selectMany",
    async (_table, options) => {
      received = options;
      return [document];
    },
    async () => {
      const records = await listRecords("documents", "workspace-a", {}, {});
      assert.equal(records.length, 1);
      assert.equal(records[0].id, "document-a");
      assert.equal(records[0].extraction_status, "Not analyzed");
      assert.equal(records[0].has_file, true);
      assert.equal("file_uri" in records[0], false);
    },
  );
  assert.deepEqual(received.where, { workspace_id: "workspace-a", deleted_at: null });
});

test("record reads cannot return records owned by another workspace", async () => {
  let received;
  await withMock(
    "selectOne",
    async (_table, options) => {
      received = options;
      return null;
    },
    async () => {
      await assert.rejects(getRecord("clients", "workspace-a", "client-b"), (error) => {
        assert.ok(error instanceof ApiError);
        assert.equal(error.status, 404);
        return true;
      });
    },
  );

  assert.deepEqual(received.where, { id: "client-b", workspace_id: "workspace-a" });
});

test("creates ignore client-supplied workspace ownership", async () => {
  let received;
  await withMock(
    "insertOne",
    async (_table, values) => {
      received = { data: values };
      return { id: "client-a", ...values };
    },
    async () => {
      await createRecord("clients", "workspace-a", {
        name: "Client",
        client_type: "Individual",
        workspace_id: "workspace-b",
      });
    },
  );

  assert.equal(received.data.workspace_id, "workspace-a");
  assert.equal("demo_mode" in received.data, false);
});

test("financial records require a valid tax year and source before they can be saved", async () => {
  await assert.rejects(
    createRecord("financials", "workspace-a", {
      client_id: "client-a",
      tax_year: "20",
      category: "Income",
      label: "Salary",
      amount: 250000,
      source: "Prior-year return",
    }),
    (error) => error instanceof ApiError && error.status === 400,
  );

  await assert.rejects(
    createRecord("financials", "workspace-a", {
      client_id: "client-a",
      tax_year: "2025",
      category: "Income",
      label: "Salary",
      amount: 250000,
      source: "   ",
    }),
    (error) => error instanceof ApiError && error.status === 400,
  );
});

test("records cannot link to a record in another workspace", async () => {
  let createCalled = false;
  await withMock(
    "selectOne",
    async (_table, options) => {
      assert.deepEqual(options.where, { id: "foreign-client", workspace_id: "workspace-a" });
      return null;
    },
    async () => {
      await withMock(
        "insertOne",
        async () => {
          createCalled = true;
          return {};
        },
        async () => {
          await assert.rejects(
            createRecord("cases", "workspace-a", {
              client_id: "foreign-client",
              title: "Case",
              service_type: "Income tax",
              status: "Open",
            }),
            (error) => error instanceof ApiError && error.status === 400,
          );
        },
      );
    },
  );
  assert.equal(createCalled, false);
});

test("updates use a workspace-scoped condition", async () => {
  let received;
  await withMock(
    "updateRows",
    async (_table, where) => {
      received = { where };
      return { count: 0 };
    },
    async () => {
      await assert.rejects(updateRecord("clients", "workspace-a", "client-b", { name: "New" }));
    },
  );
  assert.deepEqual(received.where, { id: "client-b", workspace_id: "workspace-a" });
});

test("generic delete endpoint cannot permanently delete practice records", async () => {
  await assert.rejects(
    deleteRecord("documents", "workspace-a", "doc-a"),
    (error) => error instanceof ApiError && error.status === 405,
  );
});
