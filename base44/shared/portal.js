import { DEMO_MODES } from "./demo.js";
import { requestStatusFromItems, updatedChecklist } from "./checklist-rules.js";

// Server-side rules for the guest client portal. Nothing in this module may be
// imported by browser code: every call here runs with the service role, so each
// entry point has to prove the caller holds a live token first.

const TOKEN_RE = /^[a-f0-9]{64}$/;
export const DEFAULT_LINK_DAYS = 7;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const FAILURE_WINDOW_MS = 10 * 60 * 1000;
const FAILURE_LIMIT = 25;

const UPLOAD_TYPES = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// The browser's declared type is not trusted: the first bytes must match it.
const matchesSignature = (bytes, extension) => {
  const head = Array.from(bytes.slice(0, 12));
  const ascii = String.fromCharCode(...head);
  if (extension === "pdf") return ascii.startsWith("%PDF");
  if (extension === "jpg") return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  if (extension === "png") return head[0] === 0x89 && ascii.slice(1, 4) === "PNG";
  if (extension === "webp")
    return ascii.slice(0, 4) === "RIFF" && String.fromCharCode(...head.slice(8, 12)) === "WEBP";
  return false;
};

const DENIAL = {
  invalid: "This link is not valid. Please ask your consultant to send a new one.",
  revoked: "This link has been withdrawn. Please ask your consultant for a new one.",
  expired: "This link has expired. Please ask your consultant to send a new one.",
  closed: "This request is closed, so the link is no longer active.",
  locked: "Too many unsuccessful attempts. Please try again later or request a new link.",
};

export const denialMessage = (code) => DENIAL[code] || DENIAL.invalid;

const encoder = new TextEncoder();

export function newToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function hashToken(token) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function linkState(link) {
  if (!link) return "invalid";
  if (link.revoked) return "revoked";
  if (!link.expires_at || new Date(link.expires_at).getTime() <= Date.now()) return "expired";
  return "active";
}

const rowsOf = (page) => (Array.isArray(page) ? page : page?.items || []);
const sameMode = (record, mode) => !!record && (!record.demo_mode || record.demo_mode === mode);

async function logAccess(service, entry) {
  try {
    await service.entities.PortalAccessLog.create({ occurred_at: new Date().toISOString(), ...entry });
  } catch {
    // The audit trail must never block a client mid-submission.
  }
}

async function failuresExceeded(service, tokenHash) {
  const page = await service.entities.PortalAccessLog.filter(
    { token_hash: tokenHash, outcome: "Denied" },
    { limit: 40, sort: "-created_date" },
  );
  const cutoff = Date.now() - FAILURE_WINDOW_MS;
  return (
    rowsOf(page).filter((row) => new Date(row.created_at || row.occurred_at || 0).getTime() > cutoff)
      .length >= FAILURE_LIMIT
  );
}

// Resolves a raw token to a live link. Every rejection is written to the audit log.
async function openToken(service, token) {
  const raw = String(token || "").trim();
  if (!TOKEN_RE.test(raw)) return { ok: false, code: "invalid" };

  const tokenHash = await hashToken(raw);
  if (await failuresExceeded(service, tokenHash)) return { ok: false, code: "locked" };

  const page = await service.entities.ClientLink.filter({ token_hash: tokenHash }, { limit: 1 });
  const link = rowsOf(page)[0];
  if (!link) {
    await logAccess(service, {
      token_hash: tokenHash,
      action: "Link rejected",
      outcome: "Denied",
      reason: "unknown token",
    });
    return { ok: false, code: "invalid" };
  }

  const state = linkState(link);
  if (state !== "active") {
    await logAccess(service, {
      token_hash: tokenHash,
      demo_mode: link.demo_mode || "firm",
      request_id: link.request_id,
      action: "Link rejected",
      outcome: "Denied",
      reason: state,
    });
    return { ok: false, code: state };
  }

  return { ok: true, link, tokenHash, mode: link.demo_mode || "firm" };
}

// Loads only the records this one link authorises, and only when every record
// still agrees with the link it was issued for.
export async function loadPortalContext(service, token) {
  const opened = await openToken(service, token);
  if (!opened.ok) return { ok: false, code: opened.code, message: denialMessage(opened.code) };

  const { link, tokenHash, mode } = opened;
  const request = await service.entities.DocRequest.get(link.request_id).catch(() => null);

  const mismatch =
    !request ||
    (request.demo_mode || "firm") !== mode ||
    (link.client_id && request.client_id !== link.client_id) ||
    (link.case_id && request.case_id && request.case_id !== link.case_id);

  if (mismatch) {
    await logAccess(service, {
      token_hash: tokenHash,
      demo_mode: mode,
      request_id: link.request_id,
      action: "Link rejected",
      outcome: "Denied",
      reason: "request does not match link",
    });
    return { ok: false, code: "invalid", message: denialMessage("invalid") };
  }

  if (["Cancelled", "Closed"].includes(request.status)) {
    return { ok: false, code: "closed", message: denialMessage("closed") };
  }

  const [client, linkedCase, documents] = await Promise.all([
    request.client_id ? service.entities.DemoClient.get(request.client_id).catch(() => null) : null,
    request.case_id ? service.entities.TaxCase.get(request.case_id).catch(() => null) : null,
    service.entities.Document.filter({ request_id: request.id }, { limit: 100, sort: "-created_date" }),
  ]);

  return {
    ok: true,
    link,
    tokenHash,
    mode,
    request,
    client: sameMode(client, mode) ? client : null,
    linkedCase: sameMode(linkedCase, mode) ? linkedCase : null,
    documents: rowsOf(documents).filter((doc) => !doc.demo_mode || doc.demo_mode === mode),
  };
}

const clientItemStatus = (item, doc) => {
  if (item.status === "Replacement Required") return "Replacement Required";
  if (doc?.status === "Accepted") return "Accepted";
  if (doc?.status === "Under Review") return "Under Review";
  if (item.status === "Received" || doc) return "Uploaded";
  if (item.status === "Not Applicable") return "Not Applicable";
  return "Requested";
};

// The single shape the portal browser is allowed to see. No financial figures,
// no identity numbers, no internal notes, no other clients.
export function portalPayload(context) {
  const { request, client, linkedCase, link, documents, mode } = context;
  const practice = DEMO_MODES[mode] || DEMO_MODES.firm;

  const items = (request.items || []).map((item) => {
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

  const submitted = items.filter((item) =>
    ["Uploaded", "Under Review", "Accepted"].includes(item.status),
  ).length;
  const required = items.filter((item) => item.required);

  return {
    practice: { name: practice.practiceName, lawyer: practice.lawyerName, mode },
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
        (item) => !["Uploaded", "Under Review", "Accepted", "Not Applicable"].includes(item.status),
      ).length,
      accepted: items.filter((item) => item.status === "Accepted").length,
    },
    items,
    questions: (request.questions || []).map((question) => ({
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

export async function readPortal(service, token) {
  const context = await loadPortalContext(service, token);
  if (!context.ok) return { ok: false, code: context.code, message: context.message };

  await Promise.all([
    logAccess(service, {
      token_hash: context.tokenHash,
      demo_mode: context.mode,
      request_id: context.request.id,
      action: "Link opened",
      outcome: "Allowed",
    }),
    service.entities.ClientLink.update(context.link.id, {
      access_count: (context.link.access_count || 0) + 1,
      last_used_at: new Date().toISOString(),
    }).catch(() => null),
  ]);

  return { ok: true, portal: portalPayload(context) };
}

export async function saveAnswers(service, token, answers) {
  const context = await loadPortalContext(service, token);
  if (!context.ok) return { ok: false, code: context.code, message: context.message };

  const existing = context.request.questions || [];
  let changed = 0;

  const questions = existing.map((question) => {
    const incoming = answers.find((entry) => entry.question === question.question);
    if (!incoming || typeof incoming.answer !== "string") return question;
    const answer = incoming.answer.trim().slice(0, 2000);
    if (answer === (question.answer || "")) return question;
    changed += 1;
    return { ...question, answer, answered_at: new Date().toISOString() };
  });

  if (!changed) return { ok: true, saved: 0, portal: portalPayload(context) };

  await service.entities.DocRequest.update(context.request.id, { questions });
  await logAccess(service, {
    token_hash: context.tokenHash,
    demo_mode: context.mode,
    request_id: context.request.id,
    action: "Answers saved",
    outcome: "Allowed",
    reason: `${changed} answer(s)`,
  });
  await service.entities.ActivityLog.create({
    demo_mode: context.mode,
    actor: context.request.client_name || "Client",
    action: "Questionnaire answers saved",
    detail: `${changed} answer(s) on ${context.request.title}`,
    entity_type: "request",
    entity_id: context.request.id,
    client_id: context.request.client_id,
    client_name: context.request.client_name,
    case_id: context.request.case_id,
    occurred_at: new Date().toISOString(),
  }).catch(() => null);

  return {
    ok: true,
    saved: changed,
    portal: portalPayload({ ...context, request: { ...context.request, questions } }),
  };
}

export async function submitFile(service, token, { itemLabel, filename, mimeType, dataBase64 }) {
  const context = await loadPortalContext(service, token);
  if (!context.ok) return { ok: false, code: context.code, message: context.message };

  const items = context.request.items || [];
  const item = items.find((entry) => entry.label === itemLabel);
  if (!item)
    return { ok: false, code: "unknown_item", message: "That document is not part of this request." };

  const extension = UPLOAD_TYPES[mimeType];
  if (!extension)
    return { ok: false, code: "bad_type", message: "Please upload a PDF, JPG, PNG or WEBP file." };

  const encoded = String(dataBase64 || "");
  if (encoded.length > Math.ceil(MAX_UPLOAD_BYTES * 1.37)) {
    return { ok: false, code: "too_large", message: "That file is too large. The limit is 5 MB." };
  }

  let bytes;
  try {
    const binary = atob(encoded);
    bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  } catch {
    return { ok: false, code: "bad_file", message: "That file could not be read. Please try again." };
  }
  if (!bytes?.length) return { ok: false, code: "bad_file", message: "That file appears to be empty." };
  if (bytes.length > MAX_UPLOAD_BYTES) {
    return { ok: false, code: "too_large", message: "That file is too large. The limit is 5 MB." };
  }
  if (!matchesSignature(bytes, extension)) {
    return {
      ok: false,
      code: "bad_file",
      message: "That file does not look like a real PDF or photo. Please choose the original file.",
    };
  }

  const existingDoc =
    context.documents.find((doc) => doc.checklist_label === itemLabel) ||
    context.documents.find((doc) => doc.doc_type === itemLabel);
  if (existingDoc?.status === "Accepted") {
    return {
      ok: false,
      code: "accepted",
      message: "This document has already been accepted and cannot be replaced.",
    };
  }

  const safeName = `${String(filename || itemLabel)
    .replace(/[^\w.\- ]+/g, "_")
    .slice(0, 90)}.${extension}`;

  let fileUri;
  try {
    const uploaded = await service.integrations.Core.UploadPrivateFile({
      file: new File([bytes], safeName, { type: mimeType }),
    });
    fileUri = uploaded?.file_uri;
  } catch {
    return { ok: false, code: "upload_failed", message: "The upload did not finish. Please try again." };
  }
  if (!fileUri)
    return { ok: false, code: "upload_failed", message: "The upload did not finish. Please try again." };

  const now = new Date().toISOString();
  await service.entities.Document.create({
    demo_mode: context.mode,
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
    file_uri: fileUri,
    uploaded_at: now,
    source_uploaded: true,
    extraction_status: "Not analyzed",
    extraction_method: "None",
    notes: existingDoc ? `Replaced an earlier file submitted through the client portal.` : "",
  });

  const nextItems = items.map((entry) =>
    entry.label === itemLabel ? { ...entry, status: "Received", submitted_at: now, note: "" } : entry,
  );
  await service.entities.DocRequest.update(context.request.id, {
    items: nextItems,
    status: requestStatusFromItems(nextItems),
    submitted_date: context.request.submitted_date || now.slice(0, 10),
  });

  const checklistPatch = updatedChecklist(context.linkedCase, [itemLabel]);
  if (checklistPatch) {
    await service.entities.TaxCase.update(context.linkedCase.id, checklistPatch).catch(() => null);
  }

  await Promise.all([
    logAccess(service, {
      token_hash: context.tokenHash,
      demo_mode: context.mode,
      request_id: context.request.id,
      action: "File uploaded",
      outcome: "Allowed",
      item_label: itemLabel,
    }),
    service.entities.ActivityLog.create({
      demo_mode: context.mode,
      actor: "Client (portal)",
      action: "Document received via client portal",
      detail: `${itemLabel} — ${safeName}`,
      entity_type: "document",
      entity_id: context.request.id,
      client_id: context.request.client_id,
      client_name: context.request.client_name,
      case_id: context.request.case_id,
      occurred_at: now,
    }).catch(() => null),
  ]);

  return {
    ok: true,
    savedAs: safeName,
    portal: portalPayload({
      ...context,
      request: { ...context.request, items: nextItems, status: requestStatusFromItems(nextItems) },
    }),
  };
}

export async function issueLink(service, { requestId, demoMode, days, replacesId }) {
  const request = await service.entities.DocRequest.get(requestId).catch(() => null);
  if (!request) return { ok: false, code: "not_found", message: "This request could not be found." };
  if ((request.demo_mode || "firm") !== demoMode) {
    return {
      ok: false,
      code: "mode_mismatch",
      message: "This request belongs to the other demonstration dataset.",
    };
  }

  const previous = rowsOf(
    await service.entities.ClientLink.filter({ request_id: requestId, demo_mode: demoMode }, { limit: 20 }),
  );
  const active = previous.filter((link) => linkState(link) === "active");
  await Promise.all(
    active.map((link) =>
      service.entities.ClientLink.update(link.id, {
        revoked: true,
        revoked_at: new Date().toISOString(),
      }).catch(() => null),
    ),
  );

  const token = newToken();
  const tokenHash = await hashToken(token);
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  const link = await service.entities.ClientLink.create({
    demo_mode: demoMode,
    request_id: requestId,
    client_id: request.client_id,
    case_id: request.case_id || "",
    token,
    token_hash: tokenHash,
    expires_at: expiresAt,
    revoked: false,
    issue_count: previous.length + 1,
    label: request.title,
  });

  return {
    ok: true,
    link: { id: link.id, token, expires_at: expiresAt, issued_at: link.created_date },
    revokedPrevious: active.length + (replacesId ? 1 : 0),
  };
}

export async function revokeLink(service, { linkId, requestId, demoMode }) {
  const query = linkId ? { id: linkId } : { request_id: requestId, demo_mode: demoMode };
  const links = rowsOf(await service.entities.ClientLink.filter(query, { limit: 20 }));
  const live = links.filter((link) => linkState(link) === "active");
  await Promise.all(
    live.map((link) =>
      service.entities.ClientLink.update(link.id, { revoked: true, revoked_at: new Date().toISOString() }),
    ),
  );
  return { ok: true, revoked: live.length };
}
