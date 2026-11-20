import { NextResponse } from "next/server";
import { ApiError } from "@/lib/server/entity-service";
import { revokeClientPortalLink } from "@/lib/server/portal-service";
import { requireWorkspaceUser } from "@/lib/server/require-workspace-user";

type Context = { params: Promise<{ linkId: string }> };

export async function DELETE(request: Request, context: Context) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    const user = await requireWorkspaceUser();
    if (["read_only", "viewer"].includes(user.workspaceRole)) throw new ApiError("Permission denied", 403);
    const { linkId } = await context.params;
    return NextResponse.json(await revokeClientPortalLink(user.workspaceId, linkId), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: error.status, headers: { "Cache-Control": "private, no-store" } },
      );
    console.error("Client portal link revocation failed", error);
    return NextResponse.json(
      { ok: false, message: "The link could not be withdrawn." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
