import { NextResponse } from "next/server";
import { ApiError } from "@/lib/server/entity-service";
import { requireWorkspaceUser } from "@/lib/server/require-workspace-user";
import { documentTable } from "@/lib/server/schema";
import { store } from "@/lib/server/store";
import { readPrivateFile } from "@/lib/server/private-storage";

type Context = { params: Promise<{ documentId: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const user = await requireWorkspaceUser();
    const { documentId } = await context.params;
    const document = await store.selectOne(documentTable, {
      where: { id: documentId, workspace_id: user.workspaceId, deleted_at: null },
      select: { file_uri: true },
    });
    if (!document?.file_uri) throw new ApiError("File not found", 404);
    const { stored, bytes } = await readPrivateFile(user.workspaceId, document.file_uri);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": stored.content_type,
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(stored.file_name)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Private file read failed", error);
    return NextResponse.json({ error: "File could not be opened" }, { status: 500 });
  }
}
