import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";

async function readJson(request, limit) {
  if (!request.body) return {};
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw Object.assign(new Error("Request is too large."), { status: 413 });
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw Object.assign(new Error("Invalid JSON."), { status: 400 });
  }
}

// No caller-supplied platform or service headers are echoed or logged.
export async function handleEndpoint(
  request,
  { schema, staff = false, maxBytes = 64_000, handler, clientFactory = createClientFromRequest },
) {
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  if (request.method !== "POST")
    return Response.json(
      { error: "Method not allowed." },
      { status: 405, headers: { ...headers, Allow: "POST" } },
    );
  try {
    const parsed = schema.safeParse(await readJson(request, maxBytes));
    if (!parsed.success) return Response.json({ error: "Invalid request data." }, { status: 400, headers });
    const base44 = clientFactory(request);
    if (staff) {
      const user = await base44.auth.me();
      if (!user) return Response.json({ error: "Sign in required." }, { status: 401, headers });
      // These are prototype app roles, not firm membership or tenant isolation.
      if (!["admin", "user"].includes(user.role))
        return Response.json({ error: "Practice access required." }, { status: 403, headers });
    }
    return Response.json(await handler(base44, parsed.data), { headers });
  } catch (error) {
    const status = [400, 401, 403, 404, 413, 429].includes(error.status) ? error.status : 500;
    const message =
      {
        400: "Invalid request.",
        401: "Sign in required.",
        403: "Access denied.",
        404: "Record not found.",
        413: "Request is too large.",
        429: "Please wait and try again.",
      }[status] || "The request could not be completed. Please try again.";
    return Response.json({ error: message }, { status, headers });
  }
}
