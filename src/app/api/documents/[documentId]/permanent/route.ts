import { NextResponse } from "next/server";
import { ApiError } from "@/lib/server/entity-service";
import { permanentlyDeleteTrashedDocument } from "@/lib/server/document-trash";
import { requireWorkspaceUser } from "@/lib/server/require-workspace-user";

type Context = { params: Promise<{ documentId: string }> };

export async function DELETE(request: Request, context: Context) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    const user = await requireWorkspaceUser();
    if (["read_only", "viewer"].includes(user.workspaceRole)) throw new ApiError("Permission denied", 403);
    const { documentId } = await context.params;
    return NextResponse.json(await permanentlyDeleteTrashedDocument(user.workspaceId, user.id, documentId));
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Permanently delete trashed document failed", error);
    return NextResponse.json(
      { error: "The document and its stored file could not be permanently deleted." },
      { status: 500 },
    );
  }
}
