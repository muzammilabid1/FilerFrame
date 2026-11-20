import { NextResponse } from "next/server";
import { ApiError, deleteRecord, getRecord, updateRecord } from "@/lib/server/entity-service";
import { readBoundedJson } from "@/lib/server/http";
import { requireWorkspaceUser } from "@/lib/server/require-workspace-user";

type Context = { params: Promise<{ resource: string; id: string }> };

function requestError(error: unknown) {
  if (error instanceof ApiError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error("Data API request failed", error);
  return NextResponse.json({ error: "Unable to complete this request" }, { status: 500 });
}

export async function GET(_request: Request, context: Context) {
  try {
    const user = await requireWorkspaceUser();
    const { resource, id } = await context.params;
    return NextResponse.json(await getRecord(resource, user.workspaceId, id));
  } catch (error) {
    return requestError(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    const user = await requireWorkspaceUser();
    if (["read_only", "viewer"].includes(user.workspaceRole)) throw new ApiError("Permission denied", 403);
    const { resource, id } = await context.params;
    const body = await readBoundedJson(request);
    return NextResponse.json(await updateRecord(resource, user.workspaceId, id, body));
  } catch (error) {
    return requestError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    const user = await requireWorkspaceUser();
    if (["read_only", "viewer"].includes(user.workspaceRole)) throw new ApiError("Permission denied", 403);
    const { resource, id } = await context.params;
    return NextResponse.json(await deleteRecord(resource, user.workspaceId, id));
  } catch (error) {
    return requestError(error);
  }
}
