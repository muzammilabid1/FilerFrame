import { NextResponse } from "next/server";
import { ApiError } from "@/lib/server/entity-service";
import { moveDocumentToTrash } from "@/lib/server/document-trash";
import { requireWorkspaceUser } from "@/lib/server/require-workspace-user";

type Context = { params: Promise<{ documentId: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    const user = await requireWorkspaceUser();
    if (["read_only", "viewer"].includes(user.workspaceRole)) throw new ApiError("Permission denied", 403);
    const { documentId } = await context.params;
    return NextResponse.json(await moveDocumentToTrash(user.workspaceId, user.id, documentId));
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Move document to Trash failed", error);
    return NextResponse.json({ error: "Document could not be moved to Trash" }, { status: 500 });
  }
}
