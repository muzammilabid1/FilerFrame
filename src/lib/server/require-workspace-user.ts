import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/server/auth";
import { ApiError } from "@/lib/server/entity-service";
import { userTable, workspaceMemberTable } from "@/lib/server/schema";
import { store } from "@/lib/server/store";

export async function requireWorkspaceUser() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  const workspaceId = session?.user?.workspaceId;
  if (!userId || !workspaceId) throw new ApiError("Sign in is required", 401);
  const membership = await store.selectOne(workspaceMemberTable, {
    where: { user_id: userId, workspace_id: workspaceId },
    select: { role: true },
  });
  if (!membership) throw new ApiError("Workspace access is no longer available", 403);
  const user = await store.selectOne(userTable, {
    where: { id: userId },
    select: { session_version: true },
  });
  if (!user || user.session_version !== session.user?.sessionVersion)
    throw new ApiError("Your session has expired. Sign in again.", 401);
  return { id: userId, workspaceId, workspaceRole: membership.role };
}
