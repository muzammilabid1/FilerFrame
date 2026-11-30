import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError } from "@/lib/server/entity-service";
import { readBoundedJson } from "@/lib/server/http";
import { requireWorkspaceUser } from "@/lib/server/require-workspace-user";
import { userTable } from "@/lib/server/schema";
import { store } from "@/lib/server/store";

const profileSchema = z.object({ name: z.string().trim().min(1).max(80) }).strict();

function privateResponse(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function PATCH(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);

    const user = await requireWorkspaceUser();
    const parsed = profileSchema.safeParse(await readBoundedJson(request, 8_000));
    if (!parsed.success) throw new ApiError("Enter a display name of up to 80 characters", 400);

    await store.updateRows(userTable, { id: user.id }, { name: parsed.data.name });
    return privateResponse({ user: { name: parsed.data.name } });
  } catch (error) {
    if (error instanceof ApiError) return privateResponse({ error: error.message }, error.status);
    console.error("Profile update failed", error);
    return privateResponse({ error: "Your display name could not be saved" }, 500);
  }
}
