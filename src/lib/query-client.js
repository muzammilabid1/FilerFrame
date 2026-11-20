import { QueryClient } from "@tanstack/react-query";

// Providers creates its own client. Never put a shared QueryClient at module
// scope on the server, where it could mix different visitors' cached data.
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, refetchOnWindowFocus: false },
    },
  });
