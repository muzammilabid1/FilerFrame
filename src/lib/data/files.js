export const privateFileUrl = (documentId) => `/api/files/${encodeURIComponent(documentId)}`;

export async function uploadPrivateFile(file) {
  const url = `/api/files?name=${encodeURIComponent(file.name || "document")}`;
  const response = await fetch(url, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || "File could not be uploaded");
    error.status = response.status;
    throw error;
  }
  return result;
}
