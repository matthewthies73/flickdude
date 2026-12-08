import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,                      // Fire TV Wi-Fi blips; don't give up on the first failure
      refetchOnWindowFocus: false,   // no browser windows on a TV; AppState wiring comes later
      staleTime: 5 * 60 * 1000,      // 5 min default; useHome overrides with Infinity
      gcTime: 30 * 60 * 1000,        // keep unused data 30 min (Back from Details is instant)
    },
  },
})