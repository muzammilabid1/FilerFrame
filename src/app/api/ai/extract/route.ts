import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError } from "@/lib/server/entity-service";
import { extractStoredDocument } from "@/lib/server/ai-extraction";
import { readBoundedJson } from "@/lib/server/http";
import { requireWorkspaceUser } from "@/lib/server/require-workspace-user";

const inputSchema = z.object({ documentId: z.string().min(1).max(64) });

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    const user = await requireWorkspaceUser();
    if (["read_only", "viewer"].includes(user.workspaceRole)) throw new ApiError("Permission denied", 403);
    const parsed = inputSchema.safeParse(await readBoundedJson(request, 20_000));
    if (!parsed.success) throw new ApiError("Invalid extraction request", 400);
    const result = await extractStoredDocument(user.workspaceId, parsed.data.documentId);
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: error.status, headers: { "Cache-Control": "private, no-store" } },
      );
    console.error("Document extraction failed", error instanceof Error ? error.name : "unknown error");
    return NextResponse.json(
      { ok: false, error: "The document could not be read." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
