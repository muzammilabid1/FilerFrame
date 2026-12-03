import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { ApiError } from "@/lib/server/entity-service";
import { sendAuthEmail } from "@/lib/server/auth-email";
import { buildBrandedEmail } from "@/lib/server/email-template";
import {
  createPortalAccessSession,
  hasPortalAccessSession,
  hashPortalVerificationCode,
} from "@/lib/server/portal-auth";
import {
  activityLogTable,
  clientLinkTable,
  clientTable,
  docRequestTable,
  documentTable,
  portalAccessLogTable,
  portalVerificationCodeTable,
  taxCaseTable,
  workspaceTable,
} from "@/lib/server/schema";
import { deletePrivateFile, storePrivateFile } from "@/lib/server/private-storage";
import { store } from "@/lib/server/store";
const TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MIME_TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
const DENIAL_MESSAGES: Record<string, string> = {
  invalid: "This link is not valid. Please ask your consultant to send a new one.",
  revoked: "This link has been withdrawn. Please ask your consultant for a new one.",
  expired: "This link has expired. Please ask your consultant to send a new one.",
  closed: "This request is closed, so the link is no longer active.",
  locked: "Too many unsuccessful attempts. Please try again later or request a new link.",
};

type PortalContext = {
  link: Record<string, any>;
  request: Record<string, any>;
  client: Record<string, any> | null;
  linkedCase: Record<string, any> | null;
  documents: Record<string, any>[];
  tokenHash: string;
  workspace: Record<string, any> | null;
};

type PortalOpenOptions = {
  accessCookie?: string;
  requireVerified?: boolean;
  includeData?: boolean;
};

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function logAccess(context: Pick<PortalContext, "link" | "tokenHash">, entry: Record<string, unknown>) {
  await store
    .insertOne(portalAccessLogTable, {
      workspace_id: context.link.workspace_id,
      token_hash: context.tokenHash,
      request_id: context.link.request_id,
      occurred_at: new Date(),
      ...entry,
    })
    .catch(() => undefined);
}

function denial(code: string): never {
  throw new ApiError(DENIAL_MESSAGES[code] || DENIAL_MESSAGES.invalid, 404);
}

async function openPortal(token: string, options: PortalOpenOptions = {}): Promise<PortalContext> {
  if (!TOKEN_PATTERN.test(token)) return denial("invalid");
  const hash = tokenHash(token);
  const link = await store.selectOne(clientLinkTable, { where: { token_hash: hash } });
  if (!link) return denial("invalid");

  const recentFailures = await store.countRows(portalAccessLogTable, {
    workspace_id: link.workspace_id,
    token_hash: hash,
    outcome: "Denied",
    created_date: { gte: new Date(Date.now() - 10 * 60 * 1000) },
  });
  if (recentFailures >= 25) return denial("locked");

  let state = "active";
  if (link.revoked) state = "revoked";
  else if (!link.expires_at || new Date(link.expires_at).getTime() <= Date.now()) state = "expired";
  if (state !== "active") {
    await logAccess(
      { link, tokenHash: hash },
      {
        action: "Link rejected",
        outcome: "Denied",
        reason: state,
      },
    );
    return denial(state);
  }

  const requestSummary = await store.selectOne(docRequestTable, {
    where: { id: link.request_id, workspace_id: link.workspace_id },
    select: { id: true, workspace_id: true, client_id: true, case_id: true, status: true },
  });
  const mismatch =
    !requestSummary ||
    (link.client_id && requestSummary.client_id !== link.client_id) ||
    (link.case_id && requestSummary.case_id && requestSummary.case_id !== link.case_id);
  if (mismatch) {
    await logAccess(
      { link, tokenHash: hash },
      {
        action: "Link rejected",
        outcome: "Denied",
        reason: "request does not match link",
      },
    );
    return denial("invalid");
  }
  if (["Cancelled", "Closed"].includes(requestSummary.status)) return denial("closed");
  if (options.requireVerified && !hasPortalAccessSession(options.accessCookie || "", link.id, hash))
    throw new ApiError("Enter the email verification code to continue.", 401);

  const request =
    options.includeData === false
      ? requestSummary
      : await store.selectOne(docRequestTable, {
          where: { id: link.request_id, workspace_id: link.workspace_id },
        });
  if (!request) return denial("invalid");

  const [workspace, client] = await Promise.all([
    options.includeData === false
      ? null
      : store.selectOne(workspaceTable, { where: { id: link.workspace_id } }),
    request.client_id
      ? store.selectOne(clientTable, {
          where: { id: request.client_id, workspace_id: link.workspace_id },
          select: options.includeData === false ? { email: true } : undefined,
        })
      : null,
  ]);
  if (options.includeData !== false && !workspace) return denial("invalid");
  const [linkedCase, documents] =
    options.includeData === false
      ? [null, []]
      : await Promise.all([
          request.case_id
            ? store.selectOne(taxCaseTable, {
                where: { id: request.case_id, workspace_id: link.workspace_id },
              })
            : null,
          store.selectMany(documentTable, {
            where: { request_id: request.id, workspace_id: link.workspace_id, deleted_at: null },
            orderBy: { created_date: "desc" },
            take: 100,
          }),
        ]);

  return {
    link,
    request,
    client,
    linkedCase,
    documents,
    tokenHash: hash,
    workspace,
  };
}

function clientItemStatus(item: Record<string, any>, doc: Record<string, any> | undefined) {
  if (item.status === "Replacement Required") return "Replacement Required";
  if (doc?.status === "Accepted") return "Accepted";
  if (doc?.status === "Under Review") return "Under Review";
  if (item.status === "Received" || doc) return "Uploaded";
  if (item.status === "Not Applicable") return "Not Applicable";
  return "Requested";
}

function toPortalPayload(context: PortalContext) {
  const { request, client, linkedCase, link, documents, workspace } = context;
  const requestItems = Array.isArray(request.items) ? request.items : [];
  const questions = Array.isArray(request.questions) ? request.questions : [];
  const items = requestItems.map((item: Record<string, any>) => {
    const doc =
      documents.find((record) => record.checklist_label === item.label) ||
      documents.find((record) => record.doc_type === item.label);
    return {
      label: item.label,
      required: item.required !== false,
      note: item.note || "",
      status: clientItemStatus(item, doc),
      canReplace: !!doc && doc.status !== "Accepted" && item.status !== "Accepted",
      file: doc
        ? {
            name: doc.filename || doc.name,
            uploadedAt: doc.uploaded_at || doc.created_date,
            status: doc.status,
          }
        : null,
    };
  });
  const submitted = items.filter((item: Record<string, any>) =>
    ["Uploaded", "Under Review", "Accepted"].includes(item.status),
  ).length;
  const required = items.filter((item: Record<string, any>) => item.required);

  return {
    practice: { name: workspace?.name || "Practice", lawyer: null },
    clientName: request.client_name || client?.name || "Client",
    requestTitle: request.title,
    purpose: request.message || "",
    serviceLabel: linkedCase?.service_type || request.case_title || "Tax matter",
    taxYear: linkedCase?.tax_year || "",
    dueDate: request.due_date || "",
    linkExpiresAt: link.expires_at,
    counts: {
      total: items.length,
      submitted,
      remaining: required.filter(
        (item: Record<string, any>) =>
          !["Uploaded", "Under Review", "Accepted", "Not Applicable"].includes(item.status),
      ).length,
      accepted: items.filter((item: Record<string, any>) => item.status === "Accepted").length,
    },
    items,
    questions: questions.map((question: Record<string, any>) => ({
      question: question.question,
      answer: question.answer || "",
    })),
    history: documents.map((doc) => ({
      id: doc.id,
      label: doc.checklist_label || doc.doc_type || doc.name,
      name: doc.filename || doc.name,
      uploadedAt: doc.uploaded_at || doc.created_date,
      status: doc.status,
    })),
  };
}

function maskedEmail(email: string) {
  const [local, domain] = email.split("@");
  return `${local.slice(0, 1)}***@${domain}`;
}

export async function requestClientPortalCode(token: string) {
  const context = await openPortal(token, { includeData: false });
  const email = context.client?.email?.trim();
  if (!email || !/^\S+@\S+\.\S+$/.test(email))
    throw new ApiError("Ask your consultant to add a valid email address to your client record.", 400);

  const latest = await store.selectOne(portalVerificationCodeTable, {
    where: { link_id: context.link.id },
    orderBy: { created_date: "desc" },
  });
  const elapsed = latest ? Date.now() - new Date(latest.created_date).getTime() : 60_000;
  if (latest && elapsed < 60_000)
    return {
      ok: true,
      maskedEmail: maskedEmail(email),
      resendAfterSeconds: Math.ceil((60_000 - elapsed) / 1000),
    };

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const codeHash = hashPortalVerificationCode(context.link.id, code);
  await store.transaction(async (transaction) => {
    await transaction.updateRows(
      portalVerificationCodeTable,
      { link_id: context.link.id, used_at: null },
      { used_at: new Date() },
    );
    await transaction.insertOne(portalVerificationCodeTable, {
      link_id: context.link.id,
      code_hash: codeHash,
      expires_at: new Date(Date.now() + 10 * 60 * 1000),
    });
  });

  try {
    const emailContent = buildBrandedEmail({
      title: "Your secure portal code",
      message: "Enter this code on the client portal page to view the document request and upload files.",
      code,
      note: "This code expires in 10 minutes.",
    });
    const sent = await sendAuthEmail(
      email,
      "Your secure FilerFrame client portal code",
      emailContent.text,
      emailContent.html,
    );
    if (!sent) throw new Error("SMTP is not configured");
  } catch (error) {
    await store.updateRows(
      portalVerificationCodeTable,
      { link_id: context.link.id, code_hash: codeHash, used_at: null },
      { used_at: new Date() },
    );
    console.error("Client portal verification email failed", error instanceof Error ? error.name : "unknown");
    throw new ApiError("We could not send the verification code. Please contact your consultant.", 503);
  }

  return { ok: true, maskedEmail: maskedEmail(email), resendAfterSeconds: 60 };
}

export async function verifyClientPortalCode(token: string, code: string) {
  const context = await openPortal(token, { includeData: false });
  if (!context.client?.email) throw new ApiError("Ask your consultant to add an email address first.", 400);
  const now = new Date();
  const record = await store.selectOne(portalVerificationCodeTable, {
    where: {
      link_id: context.link.id,
      used_at: null,
      expires_at: { gt: now },
      attempts: { lt: 5 },
    },
    orderBy: { created_date: "desc" },
  });
  if (!record) throw new ApiError("That code is invalid or expired. Request a new code.", 400);

  const digest = Buffer.from(hashPortalVerificationCode(context.link.id, code), "hex");
  const storedDigest = Buffer.from(record.code_hash, "hex");
  const matches = digest.length === storedDigest.length && timingSafeEqual(digest, storedDigest);
  if (!matches) {
    await store.updateRows(
      portalVerificationCodeTable,
      { id: record.id, used_at: null, attempts: { lt: 5 } },
      { attempts: { increment: 1 } },
    );
    await logAccess(context, { action: "Portal code rejected", outcome: "Denied", reason: "invalid code" });
    throw new ApiError("That code is incorrect. Check it and try again.", 400);
  }

  const consumed = await store.updateRows(
    portalVerificationCodeTable,
    { id: record.id, used_at: null, expires_at: { gt: now }, attempts: { lt: 5 } },
    { used_at: now },
  );
  if (!consumed.count) throw new ApiError("That code is invalid or expired. Request a new code.", 400);

  const access = createPortalAccessSession(context.link.id, context.tokenHash, context.link.expires_at);
  await logAccess(context, { action: "Portal email verified", outcome: "Allowed" });
  return { ok: true, sessionValue: access.value, expiresAt: access.expiresAt };
}

export async function readClientPortal(token: string, accessCookie: string) {
  const context = await openPortal(token, { accessCookie, requireVerified: true });
  await Promise.all([
    logAccess(context, { action: "Link opened", outcome: "Allowed" }),
    store.updateRows(
      clientLinkTable,
      { id: context.link.id, workspace_id: context.link.workspace_id },
      { access_count: { increment: 1 }, last_used_at: new Date() },
    ),
  ]);
  return { ok: true, portal: toPortalPayload(context) };
}

export async function saveClientPortalAnswers(token: string, incoming: unknown, accessCookie: string) {
  const context = await openPortal(token, { accessCookie, requireVerified: true });
  const answers = Array.isArray(incoming) ? incoming : [];
  const existing = Array.isArray(context.request.questions) ? context.request.questions : [];
  let changed = 0;
  const questions = existing.map((question: Record<string, any>) => {
    const answer = answers.find((entry: Record<string, any>) => entry.question === question.question);
    if (!answer || typeof answer.answer !== "string") return question;
    const cleanAnswer = answer.answer.trim().slice(0, 2000);
    if (cleanAnswer === (question.answer || "")) return question;
    changed += 1;
    return { ...question, answer: cleanAnswer, answered_at: new Date().toISOString() };
  });
  if (changed) {
    await store.updateRows(
      docRequestTable,
      { id: context.request.id, workspace_id: context.link.workspace_id },
      { questions },
    );
    await Promise.all([
      logAccess(context, { action: "Answers saved", outcome: "Allowed", reason: `${changed} answer(s)` }),
      store
        .insertOne(activityLogTable, {
          workspace_id: context.link.workspace_id,
          actor: context.request.client_name || "Client",
          action: "Questionnaire answers saved",
          detail: `${changed} answer(s) on ${context.request.title}`,
          entity_type: "request",
          entity_id: context.request.id,
          client_id: context.request.client_id,
          client_name: context.request.client_name,
          case_id: context.request.case_id,
          occurred_at: new Date(),
        })
        .catch(() => undefined),
    ]);
  }
  return {
    ok: true,
    saved: changed,
    portal: toPortalPayload({ ...context, request: { ...context.request, questions } }),
  };
}

export async function submitClientPortalFile(
  token: string,
  itemLabel: string,
  filename: string,
  contentType: string,
  bytes: Uint8Array,
  accessCookie: string,
) {
  const context = await openPortal(token, { accessCookie, requireVerified: true });
  const items = Array.isArray(context.request.items) ? context.request.items : [];
  const item = items.find((entry: Record<string, any>) => entry.label === itemLabel);
  if (!item) throw new ApiError("That document is not part of this request.", 400);
  if (!MIME_TYPES.has(contentType)) throw new ApiError("Please upload a PDF, JPG, PNG or WEBP file.", 415);
  if (!bytes.byteLength || bytes.byteLength > MAX_UPLOAD_BYTES)
    throw new ApiError("That file is too large. The limit is 5 MB.", 413);

  const existingDoc =
    context.documents.find((doc) => doc.checklist_label === itemLabel) ||
    context.documents.find((doc) => doc.doc_type === itemLabel);
  if (existingDoc?.status === "Accepted")
    throw new ApiError("This document has already been accepted and cannot be replaced.", 409);

  const extension =
    contentType === "application/pdf"
      ? "pdf"
      : contentType === "image/jpeg"
        ? "jpg"
        : contentType === "image/png"
          ? "png"
          : "webp";
  const safeName = `${filename.replace(/[^\w.\- ]+/g, "_").slice(0, 90) || itemLabel}.${extension}`;
  const stored = await storePrivateFile(context.link.workspace_id, safeName, contentType, bytes);
  const now = new Date();
  const nextItems = items.map((entry: Record<string, any>) =>
    entry.label === itemLabel
      ? { ...entry, status: "Received", submitted_at: now.toISOString(), note: "" }
      : entry,
  );
  const nextStatus = requestStatusFromItems(nextItems);
  try {
    await store.transaction(async (transaction) => {
      await transaction.insertOne(documentTable, {
        workspace_id: context.link.workspace_id,
        name: safeName,
        filename: safeName,
        client_id: context.request.client_id,
        client_name: context.request.client_name,
        case_id: context.request.case_id,
        request_id: context.request.id,
        checklist_label: itemLabel,
        doc_type: itemLabel,
        category: existingDoc?.category || "Client submission",
        status: "Received",
        uploaded_by: "Client (portal)",
        file_uri: stored.id,
        uploaded_at: now,
        source_uploaded: true,
        extraction_status: "Not analyzed",
        extraction_method: "None",
        notes: existingDoc ? "Replaced an earlier file submitted through the client portal." : "",
      });
      const requestUpdate = await transaction.updateRows(
        docRequestTable,
        { id: context.request.id, workspace_id: context.link.workspace_id },
        {
          items: nextItems,
          status: nextStatus,
          submitted_date: context.request.submitted_date || now.toISOString().slice(0, 10),
        },
      );
      if (!requestUpdate.count) throw new ApiError("This request is no longer available.", 404);
      if (context.linkedCase?.checklist?.length) {
        const patch = updatedChecklist(context.linkedCase, [itemLabel]);
        if (patch) {
          await transaction.updateRows(
            taxCaseTable,
            { id: context.linkedCase.id, workspace_id: context.link.workspace_id },
            patch,
          );
        }
      }
    });
  } catch (error) {
    await deletePrivateFile(context.link.workspace_id, stored.id).catch(() => undefined);
    throw error;
  }
  await Promise.all([
    logAccess(context, { action: "File uploaded", outcome: "Allowed", item_label: itemLabel }),
    store
      .insertOne(activityLogTable, {
        workspace_id: context.link.workspace_id,
        actor: "Client (portal)",
        action: "Document received via client portal",
        detail: `${itemLabel} — ${safeName}`,
        entity_type: "document",
        entity_id: context.request.id,
        client_id: context.request.client_id,
        client_name: context.request.client_name,
        case_id: context.request.case_id,
        occurred_at: now,
      })
      .catch(() => undefined),
  ]);
  const updated = await openPortal(token, { accessCookie, requireVerified: true });
  return { ok: true, savedAs: safeName, portal: toPortalPayload(updated) };
}

export async function createClientPortalLink(workspaceId: string, requestId: string, days: number) {
  const request = await store.selectOne(docRequestTable, {
    where: { id: requestId, workspace_id: workspaceId },
  });
  if (!request) throw new ApiError("This request could not be found.", 404);
  if (!request.client_id)
    throw new ApiError("Add a client with an email address before creating a portal link.", 400);
  const client = await store.selectOne(clientTable, {
    where: { id: request.client_id, workspace_id: workspaceId },
    select: { email: true },
  });
  if (!client?.email?.trim())
    throw new ApiError("Add the client's email address before creating a portal link.", 400);
  const previous = await store.selectMany(clientLinkTable, {
    where: { request_id: requestId, workspace_id: workspaceId },
    take: 50,
  });
  const active = previous.filter(
    (link: Record<string, any>) =>
      !link.revoked && link.expires_at && new Date(link.expires_at).getTime() > Date.now(),
  );
  const rawToken = randomBytes(32).toString("hex");
  const expiry = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const created = await store.transaction(async (transaction) => {
    if (active.length) {
      await transaction.updateRows(
        clientLinkTable,
        { id: { in: active.map((link: Record<string, any>) => link.id) }, workspace_id: workspaceId },
        { revoked: true, revoked_at: new Date() },
      );
    }
    return transaction.insertOne(clientLinkTable, {
      workspace_id: workspaceId,
      request_id: requestId,
      client_id: request.client_id,
      case_id: request.case_id || null,
      token_hash: tokenHash(rawToken),
      expires_at: expiry,
      revoked: false,
      issue_count: previous.length + 1,
      label: request.title,
    });
  });
  return {
    ok: true,
    token: rawToken,
    link: {
      id: created.id,
      token: rawToken,
      expires_at: expiry.toISOString(),
      issued_at: created.created_date.toISOString(),
    },
    revokedPrevious: active.length,
  };
}

export async function revokeClientPortalLink(workspaceId: string, linkId: string) {
  const result = await store.updateRows(
    clientLinkTable,
    { id: linkId, workspace_id: workspaceId, revoked: false },
    { revoked: true, revoked_at: new Date() },
  );
  if (!result.count) throw new ApiError("Active link could not be found.", 404);
  return { ok: true, revoked: 1 };
}

function updatedChecklist(caseRecord: Record<string, any> | null, labels: string[]) {
  if (!caseRecord || !Array.isArray(caseRecord.checklist) || !caseRecord.checklist.length) return null;
  const checklist = caseRecord.checklist.map((item: Record<string, any>) =>
    item.kind === "document" && labels.includes(item.label) && item.status !== "Received"
      ? { ...item, status: "Received" }
      : item,
  );
  if (JSON.stringify(checklist) === JSON.stringify(caseRecord.checklist)) return null;
  const received = checklist.filter((item: Record<string, any>) => item.status === "Received").length;
  return {
    checklist,
    progress: Math.round((received / checklist.length) * 100),
    status: ["Waiting for Client", "Information Requested"].includes(caseRecord.status)
      ? "Documents Received"
      : caseRecord.status,
  };
}

function requestStatusFromItems(items: Record<string, any>[]) {
  const required = items.filter((item) => item.required !== false);
  if (!required.length) return "Sent";
  return required.every((item) => ["Received", "Not Applicable"].includes(item.status))
    ? "Submitted"
    : "Partially Submitted";
}
