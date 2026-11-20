import { useQuery } from "@tanstack/react-query";
import { db } from "@/lib/data/client";
import { useAuth } from "@/features/auth/components/AuthProvider";

// Absolute client-portal address. Only the staff dashboard renders this; the
// guest browser only ever sends the token back to the server for validation.
export const clientLinkUrl = (token) =>
  typeof window === "undefined" || !token ? "" : `${window.location.origin}/client/${token}`;

export const isLinkLive = (link) =>
  !!link && !link.revoked && !!link.expires_at && new Date(link.expires_at).getTime() > Date.now();

export const activeClientLink = (links = []) => links.find(isLinkLive) || null;

export function useClientLinks(requestId) {
  const { user, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["client-links", requestId, user?.id, user?.workspaceId],
    enabled: isAuthenticated && !!user?.id && !!user?.workspaceId && !!requestId,
    queryFn: async () => {
      return db.links.filter({ request_id: requestId }, { limit: 10, sort: "-created_date" });
    },
  });
}
