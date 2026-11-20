import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { ApiError } from "@/lib/server/entity-service";
import { storedFileTable } from "@/lib/server/schema";
import { store } from "@/lib/server/store";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

function storageRoot() {
  const root = path.resolve(
    /* turbopackIgnore: true */
    process.env.PRIVATE_UPLOAD_DIR || path.join(process.cwd(), "data", "private-uploads"),
  );
  const publicRoot = path.resolve(process.cwd(), "public") + path.sep;
  if (root === path.resolve(process.cwd(), "public") || root.startsWith(publicRoot))
    throw new Error("PRIVATE_UPLOAD_DIR must be outside the public directory");
  return root;
}

function cleanFileName(input: string) {
  const leaf = input.split(/[\\/]/).pop() || "document";
  const cleaned = leaf
    .replace(/[\u0000-\u001f\u007f"<>:|?*]/g, "_")
    .trim()
    .slice(0, 180);
  return cleaned || "document";
}

function matchesSignature(bytes: Uint8Array, contentType: string) {
  const ascii = String.fromCharCode(...bytes.slice(0, 12));
  if (contentType === "application/pdf") return ascii.startsWith("%PDF-");
  if (contentType === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (contentType === "image/png") return bytes[0] === 0x89 && ascii.slice(1, 4) === "PNG";
  if (contentType === "image/webp") return ascii.slice(0, 4) === "RIFF" && ascii.slice(8, 12) === "WEBP";
  return false;
}

export function validatePrivateFile(contentType: string, bytes: Uint8Array) {
  if (!allowedTypes.has(contentType)) throw new ApiError("Unsupported file type", 415);
  if (!bytes.byteLength || bytes.byteLength > MAX_FILE_BYTES) throw new ApiError("Invalid file size", 413);
  if (!matchesSignature(bytes, contentType))
    throw new ApiError("File contents do not match its declared type", 400);
}

export async function storePrivateFile(
  workspaceId: string,
  requestedName: string,
  contentType: string,
  bytes: Uint8Array,
) {
  validatePrivateFile(contentType, bytes);

  const root = storageRoot();
  const objectKey = randomUUID();
  const filePath = path.join(
    /* turbopackIgnore: true */
    root,
    objectKey,
  );
  await mkdir(root, { recursive: true });
  await writeFile(filePath, bytes, { flag: "wx", mode: 0o600 });
  try {
    return await store.insertOne(
      storedFileTable,
      {
        workspace_id: workspaceId,
        object_key: objectKey,
        file_name: cleanFileName(requestedName),
        content_type: contentType,
        size: bytes.byteLength,
      },
      { id: true, file_name: true, content_type: true, size: true },
    );
  } catch (error) {
    await unlink(filePath).catch(() => undefined);
    throw error;
  }
}

export async function readPrivateFile(workspaceId: string, fileId: string) {
  const stored = await store.selectOne(storedFileTable, { where: { id: fileId, workspace_id: workspaceId } });
  if (!stored) throw new ApiError("File not found", 404);
  if (!/^[0-9a-f-]{36}$/i.test(stored.object_key)) throw new ApiError("File not found", 404);
  const filePath = path.resolve(storageRoot(), stored.object_key);
  try {
    return { stored, bytes: await readFile(/* turbopackIgnore: true */ filePath) };
  } catch {
    throw new ApiError("File is unavailable", 404);
  }
}

export async function deletePrivateFile(workspaceId: string, fileId: string) {
  const stored = await store.selectOne(storedFileTable, {
    where: { id: fileId, workspace_id: workspaceId },
    select: { id: true, object_key: true },
  });
  if (!stored) return;
  await store.deleteRows(storedFileTable, { id: stored.id, workspace_id: workspaceId });
  if (/^[0-9a-f-]{36}$/i.test(stored.object_key)) {
    await unlink(path.resolve(storageRoot(), stored.object_key)).catch(() => undefined);
  }
}
