import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError } from "@/lib/server/entity-service";
import { readBoundedJson } from "@/lib/server/http";
import { requireWorkspaceUser } from "@/lib/server/require-workspace-user";
import { workspaceTable } from "@/lib/server/schema";
import { store } from "@/lib/server/store";

const workspacePatchSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "At least one workspace field is required");

function privateResponse(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

async function readWorkspace(workspaceId: string) {
  const workspace = await store.selectOne(workspaceTable, {
    where: { id: workspaceId },
    select: { id: true, name: true },
  });
  if (!workspace) throw new ApiError("Practice workspace not found", 404);
  return workspace;
}

export async function GET() {
  try {
    const user = await requireWorkspaceUser();
    return privateResponse({ workspace: await readWorkspace(user.workspaceId) });
  } catch (error) {
    if (error instanceof ApiError) return privateResponse({ error: error.message }, error.status);
    console.error("Workspace read failed", error);
    return privateResponse({ error: "Workspace details could not be loaded" }, 500);
  }
}

export async function PATCH(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);

    const user = await requireWorkspaceUser();
    if (user.workspaceRole !== "owner")
      throw new ApiError("Only the workspace owner can update practice settings", 403);

    const parsed = workspacePatchSchema.safeParse(await readBoundedJson(request, 16_000));
    if (!parsed.success) throw new ApiError("Check the practice name and type", 400);

    await store.updateRows(workspaceTable, { id: user.workspaceId }, parsed.data);
    return privateResponse({ workspace: await readWorkspace(user.workspaceId) });
  } catch (error) {
    if (error instanceof ApiError) return privateResponse({ error: error.message }, error.status);
    console.error("Workspace update failed", error);
    return privateResponse({ error: "Practice settings could not be saved" }, 500);
  }
}
