import { NextResponse } from "next/server";
import { ApiError } from "@/lib/server/entity-service";
import { readBoundedBytes } from "@/lib/server/http";
import { requireWorkspaceUser } from "@/lib/server/require-workspace-user";
import { storePrivateFile } from "@/lib/server/private-storage";

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    const user = await requireWorkspaceUser();
    if (["read_only", "viewer"].includes(user.workspaceRole)) throw new ApiError("Permission denied", 403);
    const contentType = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const fileName = new URL(request.url).searchParams.get("name") || "document";
    const bytes = await readBoundedBytes(request, 5 * 1024 * 1024);
    const stored = await storePrivateFile(user.workspaceId, fileName, contentType, bytes);
    return NextResponse.json({ file_uri: stored.id, ...stored }, { status: 201 });
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Private file upload failed", error);
    return NextResponse.json({ error: "File could not be stored" }, { status: 500 });
  }
}
