export async function extractDocument({ data }) {
  const response = await fetch("/api/ai/extract", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ documentId: data.documentId }),
  });
  const result = await response.json().catch(() => ({}));
  return response.ok ? result : { ...result, ok: false };
}
