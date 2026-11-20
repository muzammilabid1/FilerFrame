import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError } from "@/lib/server/entity-service";
import { readBoundedJson } from "@/lib/server/http";
import { createClientPortalLink } from "@/lib/server/portal-service";
import { requireWorkspaceUser } from "@/lib/server/require-workspace-user";

const inputSchema = z.object({
  requestId: z.string().min(1).max(64),
  days: z.number().int().min(1).max(30).default(7),
});

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    const user = await requireWorkspaceUser();
    if (["read_only", "viewer"].includes(user.workspaceRole)) throw new ApiError("Permission denied", 403);
    const parsed = inputSchema.safeParse(await readBoundedJson(request, 20_000));
    if (!parsed.success) throw new ApiError("Invalid link request", 400);
    const result = await createClientPortalLink(user.workspaceId, parsed.data.requestId, parsed.data.days);
    return NextResponse.json(result, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: error.status, headers: { "Cache-Control": "private, no-store" } },
      );
    console.error("Client portal link creation failed", error);
    return NextResponse.json(
      { ok: false, message: "The link could not be created." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
