import test from "node:test";
import assert from "node:assert/strict";
import { handleEndpoint } from "../base44/shared/http.js";
import { extractionInput, portalInput, uploadInput } from "../base44/shared/schemas.js";
import { readableRecord } from "../base44/shared/staff-access.js";
import { readPortal, portalPayload, linkState, hashToken, submitFile } from "../base44/shared/portal.js";
import { extractFile } from "../base44/shared/extract-document.js";

const token = "a".repeat(64);
const post = (data) =>
  new Request("https://example.invalid/functions/test", { method: "POST", body: JSON.stringify(data) });

test("staff endpoints reject signed-out callers before privileged work", async () => {
  let invoked = false;
  const result = await handleEndpoint(post({ documentId: "doc-1", demoMode: "firm" }), {
    schema: extractionInput,
    staff: true,
    clientFactory: () => ({
      auth: {
        me: async () => {
          throw { status: 401 };
        },
      },
    }),
    handler: () => {
      invoked = true;
    },
  });
  assert.equal(result.status, 401);
  assert.equal(invoked, false);
});

test("validation and method checks run before constructing a privileged client", async () => {
  const options = {
    schema: portalInput,
    clientFactory: () => {
      throw new Error("Must not create client");
    },
  };
  assert.equal((await handleEndpoint(post({ token: "request-id" }), options)).status, 400);
  assert.equal((await handleEndpoint(new Request("https://example.invalid"), options)).status, 405);
  assert.equal(
    (
      await handleEndpoint(
        new Request("https://example.invalid", { method: "POST", body: "not json" }),
        options,
      )
    ).status,
    400,
  );
});

test("request streaming enforces the byte limit before parsing", async () => {
  const response = await handleEndpoint(post({ token }), { schema: portalInput, maxBytes: 10 });
  assert.equal(response.status, 413);
});

test("caller-scoped records must match the selected demonstration mode", async () => {
  const base44 = { entities: { Document: { get: async () => ({ id: "doc-1", demo_mode: "solo" }) } } };
  await assert.rejects(readableRecord(base44, "Document", "doc-1", "firm"), { status: 404 });
  assert.equal((await readableRecord(base44, "Document", "doc-1", "solo")).id, "doc-1");
});

test("malformed guest tokens cannot read records", async () => {
  const service = new Proxy(
    {},
    {
      get() {
        throw new Error("Guest accessed data before checking token");
      },
    },
  );
  assert.equal((await readPortal(service, "request-id")).code, "invalid");
  assert.equal((await hashToken(token)).length, 64);
});

test("revoked and expired links are denied before reading requests or files", async () => {
  for (const [patch, expected] of [
    [{ revoked: true }, "revoked"],
    [{ expires_at: "2020-01-01T00:00:00Z" }, "expired"],
  ]) {
    const service = {
      entities: {
        PortalAccessLog: { filter: async () => [], create: async () => ({}) },
        ClientLink: {
          filter: async () => [{ request_id: "req-1", expires_at: "2099-01-01T00:00:00Z", ...patch }],
        },
        DocRequest: {
          get: () => {
            throw new Error("Must not read request");
          },
        },
      },
    };
    assert.equal((await readPortal(service, token)).code, expected);
  }
  assert.equal(linkState(null), "invalid");
});

test("client payload exposes only the request-specific projection", () => {
  const payload = portalPayload({
    mode: "firm",
    link: { expires_at: "2099-01-01" },
    request: {
      title: "Salary documents",
      client_name: "Fictional Client",
      items: [{ label: "Salary Certificate" }],
      internal_notes: "never return",
      questions: [],
    },
    client: { cnic: "never return" },
    linkedCase: { service_type: "Income Tax Return", private_notes: "never return" },
    documents: [
      {
        id: "doc-1",
        doc_type: "Salary Certificate",
        filename: "sample.pdf",
        file_uri: "private://never-return",
        extracted_fields: [{ value: "never return" }],
        status: "Received",
      },
    ],
  });
  assert.equal(payload.counts.submitted, 1);
  assert.equal(JSON.stringify(payload).includes("never"), false);
});

test("declared PDF uploads require a real PDF signature", async () => {
  let uploaded = false;
  const service = {
    entities: {
      PortalAccessLog: { filter: async () => [], create: async () => ({}) },
      ClientLink: {
        filter: async () => [{ request_id: "req-1", expires_at: "2099-01-01", demo_mode: "firm" }],
      },
      DocRequest: {
        get: async () => ({ id: "req-1", demo_mode: "firm", items: [{ label: "Salary Certificate" }] }),
      },
      Document: { filter: async () => [] },
    },
    integrations: {
      Core: {
        UploadPrivateFile: async () => {
          uploaded = true;
        },
      },
    },
  };
  const input = {
    token,
    itemLabel: "Salary Certificate",
    filename: "sample.pdf",
    mimeType: "application/pdf",
    dataBase64: btoa("this is not a PDF"),
  };
  assert.equal(uploadInput.safeParse(input).success, true);
  assert.equal((await submitFile(service, token, input)).code, "bad_file");
  assert.equal(uploaded, false);
});

test("live extraction sends the actual signed file and preserves missing values", async () => {
  let call;
  const service = {
    integrations: {
      Core: {
        CreateFileSignedUrl: async ({ file_uri }) => {
          assert.equal(file_uri, "private://sample");
          return { signed_url: "https://files.example.invalid/sample.pdf" };
        },
        InvokeLLM: async (input) => {
          call = input;
          return {
            document_type: "Salary Certificate",
            fields: [{ label: "Tax Year", value: "", confidence: "Low" }],
          };
        },
      },
    },
  };
  const result = await extractFile(service, { file_uri: "private://sample", doc_type: "Salary Certificate" });
  assert.deepEqual(call.file_urls, ["https://files.example.invalid/sample.pdf"]);
  assert.equal(result.method, "Live AI");
  assert.equal(result.fields[0].value, "");
  assert.equal(result.missing, 1);
});
