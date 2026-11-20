"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/components/AuthProvider";

async function request(method = "GET", payload) {
  const response = await fetch("/api/workspace", {
    method,
    credentials: "same-origin",
    headers: payload ? { "Content-Type": "application/json" } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Practice settings could not be loaded");
  return body.workspace;
}

export function useWorkspace() {
  const { user, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["workspace", user?.id, user?.workspaceId],
    queryFn: () => request(),
    enabled: isAuthenticated && !!user?.id && !!user?.workspaceId,
    retry: false,
  });
}

export function updateWorkspace(payload) {
  return request("PATCH", payload);
}
