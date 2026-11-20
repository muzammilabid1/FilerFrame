import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { store } from "../src/lib/server/store.ts";
import {
  createPortalAccessSession,
  hashPortalVerificationCode,
  hasPortalAccessSession,
} from "../src/lib/server/portal-auth.ts";
import {
  clientLinkTable,
  demoClientTable,
  docRequestTable,
  documentTable,
  portalAccessLogTable,
  portalVerificationCodeTable,
  taxCaseTable,
  workspaceTable,
} from "../src/lib/server/schema.ts";
import { ApiError } from "../src/lib/server/entity-service.ts";
import {
  createClientPortalLink,
  readClientPortal,
  requestClientPortalCode,
  saveClientPortalAnswers,
  submitClientPortalFile,
  verifyClientPortalCode,
} from "../src/lib/server/portal-service.ts";

process.env.AUTH_SECRET ||= "test-only-filerframe-auth-secret";

async function withStoreMocks(replacements, callback) {
  const previous = Object.fromEntries(Object.keys(replacements).map((key) => [key, store[key]]));
  Object.assign(store, replacements);
  try {
    await callback();
  } finally {
    Object.assign(store, previous);
  }
}

test("portal links store only a hash and return the raw token to the caller once", async () => {
  let createdData;
  let returnedToken;
  const request = {
    id: "request-a",
    client_id: "client-a",
    case_id: null,
    title: "Tax documents",
  };
  await withStoreMocks(
    {
      selectOne: async (table) =>
        table === docRequestTable
          ? request
          : table === demoClientTable
            ? { email: "client@example.test" }
            : null,
      selectMany: async () => [],
      transaction: async (callback) =>
        callback({
          updateRows: async () => ({ count: 0 }),
          insertOne: async (_table, values) => {
            createdData = values;
            return { id: "link-a", created_date: new Date("2026-11-16T12:00:00Z") };
          },
        }),
    },
    async () => {
      const result = await createClientPortalLink("workspace-a", "request-a", 7);
      returnedToken = result.token;
      assert.match(result.token, /^[a-f0-9]{64}$/);
      assert.equal(result.link.token, result.token);
    },
  );

  assert.equal(createdData.workspace_id, "workspace-a");
  assert.equal(createdData.token_hash, createHash("sha256").update(returnedToken).digest("hex"));
  assert.notEqual(createdData.token_hash, returnedToken);
  assert.equal(createdData.token, undefined);
});

test("guest portal projection excludes internal client, case, and file details", async () => {
  const token = "a".repeat(64);
  const hash = createHash("sha256").update(token).digest("hex");
  const link = {
    id: "link-a",
    workspace_id: "workspace-a",
    token_hash: hash,
    request_id: "request-a",
    client_id: "client-a",
    case_id: "case-a",
    expires_at: new Date("2099-01-01T00:00:00Z"),
    revoked: false,
  };
  let requestRead = false;
  await withStoreMocks(
    {
      selectOne: async (table) => {
        if (table === clientLinkTable) return link;
        if (table === workspaceTable) return { id: "workspace-a", name: "Practice", practice_type: "solo" };
        if (table === docRequestTable) {
          requestRead = true;
          return {
            id: "request-a",
            workspace_id: "workspace-a",
            client_id: "client-a",
            case_id: "case-a",
            title: "Salary records",
            client_name: "Fictional Client",
            items: [{ label: "Salary Certificate" }],
            questions: [],
            internal_note: "private request note",
          };
        }
        if (table === demoClientTable)
          return {
            id: "client-a",
            name: "Fictional Client",
            email: "fictional.client@example.test",
            cnic: "private identity",
          };
        if (table === taxCaseTable)
          return { id: "case-a", service_type: "Income tax", private_notes: "private case note" };
        return null;
      },
      countRows: async () => 0,
      insertOne: async (table) => {
        assert.ok(table === portalAccessLogTable);
        return {};
      },
      updateRows: async () => ({ count: 1 }),
      selectMany: async (table) =>
        table === documentTable
          ? [
              {
                id: "document-a",
                checklist_label: "Salary Certificate",
                filename: "salary.pdf",
                status: "Received",
                file_uri: "private-file-id",
                extracted_fields: [{ value: "private financial data" }],
              },
            ]
          : [],
    },
    async () => {
      const access = createPortalAccessSession("link-a", hash, new Date("2099-01-01T00:00:00Z"));
      const projection = await readClientPortal(token, access.value);
      const serialized = JSON.stringify(projection);
      assert.equal(serialized.includes("private"), false);
      assert.equal(serialized.includes("cnic"), false);
      assert.equal(projection.portal.items[0].file.name, "salary.pdf");
    },
  );
  assert.equal(requestRead, true);
});

test("revoked links are rejected before loading request data", async () => {
  const token = "b".repeat(64);
  const hash = createHash("sha256").update(token).digest("hex");
  let requestRead = false;
  await withStoreMocks(
    {
      selectOne: async (table) => {
        if (table === clientLinkTable)
          return {
            id: "link-a",
            workspace_id: "workspace-a",
            token_hash: hash,
            request_id: "request-a",
            demo_mode: "firm",
            expires_at: new Date("2099-01-01T00:00:00Z"),
            revoked: true,
          };
        if (table === docRequestTable) requestRead = true;
        return null;
      },
      countRows: async () => 0,
      insertOne: async () => ({}),
    },
    async () => {
      await assert.rejects(
        readClientPortal(token, ""),
        (error) => error instanceof ApiError && error.message.includes("withdrawn"),
      );
    },
  );
  assert.equal(requestRead, false);
});

test("portal reads, answers, and uploads stay locked until email verification", async () => {
  const token = "c".repeat(64);
  const hash = createHash("sha256").update(token).digest("hex");
  const link = {
    id: "link-secure",
    workspace_id: "workspace-a",
    token_hash: hash,
    request_id: "request-a",
    client_id: "client-a",
    expires_at: new Date("2099-01-01T00:00:00Z"),
    revoked: false,
  };
  let documentReads = 0;
  let writes = 0;
  await withStoreMocks(
    {
      selectOne: async (table) => {
        if (table === clientLinkTable) return link;
        if (table === workspaceTable) return { id: "workspace-a", name: "Practice" };
        if (table === docRequestTable)
          return {
            id: "request-a",
            workspace_id: "workspace-a",
            client_id: "client-a",
            title: "Tax documents",
            items: [],
            questions: [],
          };
        if (table === demoClientTable) return { id: "client-a", email: "client@example.test" };
        return null;
      },
      countRows: async () => 0,
      selectMany: async (table) => {
        if (table === documentTable) documentReads += 1;
        return [];
      },
      updateRows: async () => {
        writes += 1;
        return { count: 1 };
      },
      insertOne: async () => {
        writes += 1;
        return {};
      },
    },
    async () => {
      await assert.rejects(
        readClientPortal(token, ""),
        (error) => error instanceof ApiError && error.status === 401,
      );
      await assert.rejects(
        saveClientPortalAnswers(token, [], ""),
        (error) => error instanceof ApiError && error.status === 401,
      );
      await assert.rejects(
        submitClientPortalFile(
          token,
          "Tax document",
          "sample.pdf",
          "application/pdf",
          new Uint8Array([1]),
          "",
        ),
        (error) => error instanceof ApiError && error.status === 401,
      );
    },
  );
  assert.equal(documentReads, 0);
  assert.equal(writes, 0);
});

test("a correct portal email code creates a session bound to that link", async () => {
  const token = "d".repeat(64);
  const tokenDigest = createHash("sha256").update(token).digest("hex");
  const code = "123456";
  const link = {
    id: "link-code",
    workspace_id: "workspace-a",
    token_hash: tokenDigest,
    request_id: "request-a",
    client_id: "client-a",
    expires_at: new Date("2099-01-01T00:00:00Z"),
    revoked: false,
  };
  await withStoreMocks(
    {
      selectOne: async (table) => {
        if (table === clientLinkTable) return link;
        if (table === workspaceTable) return { id: "workspace-a", name: "Practice" };
        if (table === docRequestTable)
          return {
            id: "request-a",
            workspace_id: "workspace-a",
            client_id: "client-a",
            items: [],
            questions: [],
          };
        if (table === demoClientTable) return { id: "client-a", email: "client@example.test" };
        if (table === portalVerificationCodeTable)
          return {
            id: "code-a",
            link_id: "link-code",
            code_hash: hashPortalVerificationCode("link-code", code),
            expires_at: new Date(Date.now() + 60_000),
            attempts: 0,
            used_at: null,
          };
        return null;
      },
      countRows: async () => 0,
      selectMany: async () => [],
      updateRows: async () => ({ count: 1 }),
      insertOne: async () => ({}),
    },
    async () => {
      const result = await verifyClientPortalCode(token, code);
      assert.equal(result.ok, true);
      assert.ok(hasPortalAccessSession(result.sessionValue, "link-code", tokenDigest));
      assert.equal(hasPortalAccessSession(result.sessionValue, "another-link", tokenDigest), false);
    },
  );
});
