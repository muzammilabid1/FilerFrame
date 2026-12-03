import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { ApiError } from "@/lib/server/entity-service";
import { storedFileTable } from "@/lib/server/schema";
import { store } from "@/lib/server/store";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
type StorageProvider = "local" | "minio" | "s3";
type StoredStorageProvider = StorageProvider | "r2";

const s3Clients = new Map<string, S3Client>();

function configuredProvider(): StorageProvider {
  const provider = process.env.FILE_STORAGE_PROVIDER || "local";
  if (provider !== "local" && provider !== "minio" && provider !== "s3")
    throw new Error('FILE_STORAGE_PROVIDER must be "local", "minio", or "s3"');
  return provider;
}

function getS3(provider: Exclude<StoredStorageProvider, "local">) {
  const legacyR2Endpoint =
    provider === "r2" && process.env.R2_ACCOUNT_ID
      ? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
      : undefined;
  const minio = provider === "minio";
  const endpoint = minio ? process.env.MINIO_ENDPOINT : process.env.S3_ENDPOINT || legacyR2Endpoint;
  const accessKeyId = minio
    ? process.env.MINIO_ACCESS_KEY_ID
    : process.env.S3_ACCESS_KEY_ID || process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = minio
    ? process.env.MINIO_SECRET_ACCESS_KEY
    : process.env.S3_SECRET_ACCESS_KEY || process.env.R2_SECRET_ACCESS_KEY;
  const bucket = minio
    ? process.env.MINIO_BUCKET_NAME
    : process.env.S3_BUCKET_NAME || process.env.R2_BUCKET_NAME;
  if (!accessKeyId || !secretAccessKey || !bucket)
    throw new Error(`${minio ? "MinIO" : "S3-compatible"} storage is missing its bucket or credentials`);
  let client = s3Clients.get(provider);
  if (!client) {
    client = new S3Client({
      ...(endpoint ? { endpoint, forcePathStyle: minio || process.env.S3_FORCE_PATH_STYLE !== "false" } : {}),
      region: minio
        ? process.env.MINIO_REGION || "us-east-1"
        : process.env.S3_REGION || (legacyR2Endpoint ? "auto" : "us-east-1"),
      credentials: { accessKeyId, secretAccessKey },
    });
    s3Clients.set(provider, client);
  }
  return { client, bucket };
}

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

async function putObject(
  provider: StorageProvider,
  objectKey: string,
  contentType: string,
  bytes: Uint8Array,
) {
  if (provider === "local") {
    const root = storageRoot();
    await mkdir(root, { recursive: true });
    await writeFile(path.join(root, objectKey), bytes, { flag: "wx", mode: 0o600 });
    return;
  }
  const { client, bucket } = getS3(provider);
  await client.send(
    new PutObjectCommand({ Bucket: bucket, Key: objectKey, Body: bytes, ContentType: contentType }),
  );
}

async function getObject(provider: StoredStorageProvider, objectKey: string) {
  if (provider === "local") {
    return readFile(/* turbopackIgnore: true */ path.resolve(storageRoot(), objectKey));
  }
  const { client, bucket } = getS3(provider);
  const result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: objectKey }));
  if (!result.Body) throw new Error("Stored object has no body");
  return Buffer.from(await result.Body.transformToByteArray());
}

async function removeObject(provider: StoredStorageProvider, objectKey: string) {
  if (provider === "local") {
    await unlink(path.resolve(storageRoot(), objectKey)).catch(() => undefined);
    return;
  }
  const { client, bucket } = getS3(provider);
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: objectKey }));
}

export async function storePrivateFile(
  workspaceId: string,
  requestedName: string,
  contentType: string,
  bytes: Uint8Array,
) {
  validatePrivateFile(contentType, bytes);

  const provider = configuredProvider();
  const objectKey = randomUUID();
  await putObject(provider, objectKey, contentType, bytes);
  try {
    return await store.insertOne(
      storedFileTable,
      {
        workspace_id: workspaceId,
        object_key: objectKey,
        storage_provider: provider,
        file_name: cleanFileName(requestedName),
        content_type: contentType,
        size: bytes.byteLength,
      },
      { id: true, file_name: true, content_type: true, size: true },
    );
  } catch (error) {
    await removeObject(provider, objectKey).catch(() => undefined);
    throw error;
  }
}

export async function readPrivateFile(workspaceId: string, fileId: string) {
  const stored = await store.selectOne(storedFileTable, { where: { id: fileId, workspace_id: workspaceId } });
  if (!stored || !/^[0-9a-f-]{36}$/i.test(stored.object_key)) throw new ApiError("File not found", 404);
  const provider: StoredStorageProvider =
    stored.storage_provider === "r2" ||
    stored.storage_provider === "s3" ||
    stored.storage_provider === "minio"
      ? stored.storage_provider
      : "local";
  try {
    return { stored, bytes: await getObject(provider, stored.object_key) };
  } catch (error) {
    const storageError = error as {
      name?: string;
      Code?: string;
      code?: string;
      $metadata?: { httpStatusCode?: number };
    };
    console.error("Private file retrieval failed", {
      provider,
      errorCode: storageError.Code || storageError.code || storageError.name || "UnknownStorageError",
      status: storageError.$metadata?.httpStatusCode,
    });
    throw new ApiError(
      "Stored file could not be retrieved. Check that the storage service is running and the file still exists.",
      503,
    );
  }
}

export async function deletePrivateFile(
  workspaceId: string,
  fileId: string,
  options: { strict?: boolean } = {},
) {
  const stored = await store.selectOne(storedFileTable, {
    where: { id: fileId, workspace_id: workspaceId },
    select: { id: true, object_key: true, storage_provider: true },
  });
  if (!stored) return;
  if (/^[0-9a-f-]{36}$/i.test(stored.object_key)) {
    const provider: StoredStorageProvider =
      stored.storage_provider === "r2" ||
      stored.storage_provider === "s3" ||
      stored.storage_provider === "minio"
        ? stored.storage_provider
        : "local";
    if (options.strict) await removeObject(provider, stored.object_key);
    else await removeObject(provider, stored.object_key).catch(() => undefined);
  }
  await store.deleteRows(storedFileTable, { id: stored.id, workspace_id: workspaceId });
}
