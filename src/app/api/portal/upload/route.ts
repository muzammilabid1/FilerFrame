import { NextResponse } from "next/server";
import { ApiError } from "@/lib/server/entity-service";
import { readBoundedBytes } from "@/lib/server/http";
import { enforcePortalRateLimit } from "@/lib/server/portal-rate-limit";
import { submitClientPortalFile } from "@/lib/server/portal-service";
import { getPortalAccessCookie } from "@/lib/server/portal-auth";

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    await enforcePortalRateLimit(request, "upload");
    let itemLabel: string;
    let filename: string;
    try {
      itemLabel = decodeURIComponent(request.headers.get("x-item-label") || "");
      filename = decodeURIComponent(request.headers.get("x-file-name") || "document");
    } catch {
      throw new ApiError("Invalid upload details", 400);
    }
    if (!itemLabel.trim() || itemLabel.length > 120 || !filename.trim() || filename.length > 180)
      throw new ApiError("Invalid upload details", 400);
    const contentType = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const bytes = await readBoundedBytes(request, 5 * 1024 * 1024);
    const result = await submitClientPortalFile(
      request.headers.get("x-portal-token") || "",
      itemLabel,
      filename,
      contentType,
      bytes,
      getPortalAccessCookie(request.headers.get("cookie")),
    );
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: error.status, headers: { "Cache-Control": "private, no-store" } },
      );
    console.error("Client portal upload failed", error);
    return NextResponse.json(
      { ok: false, message: "The upload did not finish. Please try again." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
