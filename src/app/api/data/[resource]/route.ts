import { NextResponse } from "next/server";
import { ApiError, createRecord, listRecords } from "@/lib/server/entity-service";
import { readBoundedJson } from "@/lib/server/http";
import { requireWorkspaceUser } from "@/lib/server/require-workspace-user";

type Context = { params: Promise<{ resource: string }> };

function requestError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error("Data API request failed", error);
  return NextResponse.json({ error: "Unable to complete this request" }, { status: 500 });
}

export async function POST(request: Request, context: Context) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    const user = await requireWorkspaceUser();
    const { resource } = await context.params;
    const bodyValue = await readBoundedJson(request);
    if (!bodyValue || typeof bodyValue !== "object" || Array.isArray(bodyValue))
      throw new ApiError("Invalid request", 400);
    const body = bodyValue as Record<string, unknown>;
    if (body.operation === "filter") {
      const result = await listRecords(resource, user.workspaceId, body.query ?? {}, body.options ?? {});
      return NextResponse.json(result);
    }
    if (body.operation === "create") {
      if (["read_only", "viewer"].includes(user.workspaceRole)) throw new ApiError("Permission denied", 403);
      const result = await createRecord(resource, user.workspaceId, body.data);
      return NextResponse.json(result, { status: 201 });
    }
    throw new ApiError("Unsupported operation", 400);
  } catch (error) {
    return requestError(error);
  }
}
