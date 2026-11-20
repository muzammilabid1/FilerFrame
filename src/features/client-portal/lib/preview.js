import { useQuery } from "@tanstack/react-query";
import { db } from "@/lib/data/client";
import { useAuth } from "@/features/auth/components/AuthProvider";

// Staff-only preview of a request inside the signed-in workspace.
export function usePreviewData(requestId) {
  const { user, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["preview-request", requestId, user?.id, user?.workspaceId],
    enabled: isAuthenticated && !!user?.id && !!user?.workspaceId && !!requestId,
    retry: false,
    queryFn: async () => {
      let request;
      try {
        request = await db.requests.get(requestId);
      } catch (error) {
        if (error?.status === 404) return { missing: true };
        throw error;
      }

      const [client, linkedCase] = await Promise.all([
        request.client_id ? db.clients.get(request.client_id).catch(() => null) : Promise.resolve(null),
        request.case_id ? db.cases.get(request.case_id).catch(() => null) : Promise.resolve(null),
      ]);

      return { missing: false, request, client, linkedCase };
    },
  });
}
