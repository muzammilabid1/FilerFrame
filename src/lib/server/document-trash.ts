import {
  activityLogTable,
  documentTable,
  docRequestTable,
  taxCaseTable,
  userTable,
} from "@/lib/server/schema";
import { store } from "@/lib/server/store";
import { ApiError } from "@/lib/server/entity-service";
import { deletePrivateFile } from "@/lib/server/private-storage";

function publicTrashDocument(record: Record<string, any>) {
  const safe: Record<string, any> = { ...record, has_file: !!record.file_uri };
  delete safe.file_uri;
  delete safe.file_url;
  delete safe.deleted_by;
  return safe;
}

export async function listTrashedDocuments(workspaceId: string) {
  const records = await store.selectMany(documentTable, {
    where: { workspace_id: workspaceId, deleted_at: { not: null } },
    orderBy: { deleted_at: "desc" },
    take: 500,
  });
  return records.map(publicTrashDocument);
}

async function activity(
  transaction: typeof store,
  workspaceId: string,
  userId: string,
  document: Record<string, any>,
  action: string,
) {
  const user = await transaction.selectOne(userTable, {
    where: { id: userId },
    select: { name: true, email: true },
  });
  await transaction.insertOne(activityLogTable, {
    workspace_id: workspaceId,
    actor: user?.name || user?.email || "Practice user",
    action,
    detail: document.name,
    entity_type: "document",
    entity_id: document.id,
    client_id: document.client_id,
    client_name: document.client_name,
    case_id: document.case_id,
    occurred_at: new Date(),
  });
}

async function updateLinkedCaseChecklist(
  transaction: typeof store,
  workspaceId: string,
  document: Record<string, any>,
  status: "Requested" | "Received",
) {
  if (!document.case_id || !document.checklist_label) return;
  const caseRecord = await transaction.selectOne(taxCaseTable, {
    where: { id: document.case_id, workspace_id: workspaceId },
  });
  if (!caseRecord || !Array.isArray(caseRecord.checklist)) return;
  const checklist = caseRecord.checklist.map((item: Record<string, any>) =>
    item.kind === "document" && item.label === document.checklist_label ? { ...item, status } : item,
  );
  if (JSON.stringify(checklist) === JSON.stringify(caseRecord.checklist)) return;
  const received = checklist.filter((item: Record<string, any>) => item.status === "Received").length;
  await transaction.updateRows(
    taxCaseTable,
    { id: document.case_id, workspace_id: workspaceId },
    { checklist, progress: checklist.length ? Math.round((received / checklist.length) * 100) : 0 },
  );
}

export async function moveDocumentToTrash(workspaceId: string, userId: string, documentId: string) {
  return store.transaction(async (transaction) => {
    const document = await transaction.selectOne(documentTable, {
      where: { id: documentId, workspace_id: workspaceId, deleted_at: null },
    });
    if (!document) throw new ApiError("This document is not in the active document list.", 404);

    const deletedAt = new Date();
    const result = await transaction.updateRows(
      documentTable,
      { id: documentId, workspace_id: workspaceId, deleted_at: null },
      { deleted_at: deletedAt, deleted_by: userId },
    );
    if (!result.count) throw new ApiError("This document has already been moved to Trash.", 409);

    if (document.request_id && document.checklist_label) {
      const request = await transaction.selectOne(docRequestTable, {
        where: { id: document.request_id, workspace_id: workspaceId },
      });
      if (request && Array.isArray(request.items)) {
        const items = request.items.map((item: Record<string, any>) =>
          item.label === document.checklist_label
            ? {
                ...item,
                status: "Replacement Required",
                note: "The practice needs a fresh copy. Please upload this document again.",
                trash_document_id: document.id,
              }
            : item,
        );
        await transaction.updateRows(
          docRequestTable,
          { id: request.id, workspace_id: workspaceId },
          { items, status: "Partially Submitted" },
        );
      }
    }
    await updateLinkedCaseChecklist(transaction, workspaceId, document, "Requested");
    await activity(transaction, workspaceId, userId, document, "Document moved to Trash");
    return { success: true, deleted_at: deletedAt.toISOString() };
  });
}

export async function restoreDocument(workspaceId: string, userId: string, documentId: string) {
  return store.transaction(async (transaction) => {
    const document = await transaction.selectOne(documentTable, {
      where: { id: documentId, workspace_id: workspaceId, deleted_at: { not: null } },
    });
    if (!document) throw new ApiError("This document is not in Trash.", 404);

    const result = await transaction.updateRows(
      documentTable,
      { id: documentId, workspace_id: workspaceId, deleted_at: { not: null } },
      { deleted_at: null, deleted_by: null },
    );
    if (!result.count) throw new ApiError("This document has already been restored.", 409);

    if (document.request_id && document.checklist_label) {
      const request = await transaction.selectOne(docRequestTable, {
        where: { id: document.request_id, workspace_id: workspaceId },
      });
      if (request && Array.isArray(request.items)) {
        const items = request.items.map((item: Record<string, any>) => {
          if (item.trash_document_id !== document.id) return item;
          const restored: Record<string, any> = { ...item, status: "Received", note: "" };
          delete restored.trash_document_id;
          return restored;
        });
        await transaction.updateRows(
          docRequestTable,
          { id: request.id, workspace_id: workspaceId },
          {
            items,
            status: items
              .filter((item: Record<string, any>) => item.required !== false)
              .every((item: Record<string, any>) => ["Received", "Not Applicable"].includes(item.status))
              ? "Submitted"
              : "Partially Submitted",
          },
        );
      }
    }
    await updateLinkedCaseChecklist(transaction, workspaceId, document, "Received");
    await activity(transaction, workspaceId, userId, document, "Document restored from Trash");
    return { success: true };
  });
}

export async function permanentlyDeleteTrashedDocument(
  workspaceId: string,
  userId: string,
  documentId: string,
  removeFile = deletePrivateFile,
) {
  const document = await store.selectOne(documentTable, {
    where: { id: documentId, workspace_id: workspaceId, deleted_at: { not: null } },
  });
  if (!document) throw new ApiError("This document is not in Trash.", 404);

  if (document.file_uri) {
    const fileReferences = await store.countRows(documentTable, { file_uri: document.file_uri });
    if (fileReferences <= 1) await removeFile(workspaceId, document.file_uri, { strict: true });
  }

  return store.transaction(async (transaction) => {
    const current = await transaction.selectOne(documentTable, {
      where: { id: documentId, workspace_id: workspaceId, deleted_at: { not: null } },
    });
    if (!current) throw new ApiError("This document is no longer in Trash.", 404);

    if (current.request_id) {
      const request = await transaction.selectOne(docRequestTable, {
        where: { id: current.request_id, workspace_id: workspaceId },
      });
      if (request && Array.isArray(request.items)) {
        const items = request.items.map((item: Record<string, any>) => {
          if (item.trash_document_id !== documentId) return item;
          const updated = { ...item };
          delete updated.trash_document_id;
          return updated;
        });
        if (JSON.stringify(items) !== JSON.stringify(request.items)) {
          await transaction.updateRows(
            docRequestTable,
            { id: request.id, workspace_id: workspaceId },
            { items },
          );
        }
      }
    }

    const deleted = await transaction.deleteRows(documentTable, {
      id: documentId,
      workspace_id: workspaceId,
      deleted_at: { not: null },
    });
    if (!deleted.count) throw new ApiError("This document could not be deleted.", 409);

    await activity(transaction, workspaceId, userId, current, "Document permanently deleted");
    return { success: true };
  });
}
