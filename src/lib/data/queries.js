import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/components/AuthProvider";

const DEFAULT_OPTIONS = { sort: "-created_date", limit: 400 };

export function useCollection(key, api, query = {}, options, queryOptions = {}) {
  const { user, isAuthenticated } = useAuth();
  const opts = options || DEFAULT_OPTIONS;
  return useQuery({
    ...queryOptions,
    queryKey: [key, user?.id, user?.workspaceId, JSON.stringify(query), JSON.stringify(opts)],
    enabled: isAuthenticated && !!user?.id && !!user?.workspaceId,
    queryFn: async () => {
      const res = await api.filter(query, opts);
      return Array.isArray(res) ? res : res?.items || [];
    },
  });
}

export function useRecord(key, api, id) {
  const { user, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: [key, user?.id, user?.workspaceId, "record", id],
    enabled: isAuthenticated && !!user?.id && !!user?.workspaceId && !!id,
    queryFn: () => api.get(id),
  });
}

export function useInvalidate() {
  const qc = useQueryClient();
  return (keys) => {
    if (!keys) return qc.invalidateQueries();
    return Promise.all(keys.map((key) => qc.invalidateQueries({ queryKey: [key] })));
  };
}
