// src/features/browse/hooks/useHome.ts
// The only way screens get home data. Screens never call getHome() directly.

import { useQuery } from '@tanstack/react-query';
import { getHome } from '../../../api/curation';
import { keys } from '../../../lib/queryKeys';

export function useHome() {
  return useQuery({
    queryKey: keys.home(),
    queryFn: getHome,
    // The fallback JSON never changes while the app runs, so never refetch.
    // Change this (e.g. 5 * 60 * 1000) when getHome() calls the Worker.
    staleTime: Infinity,
  });
}
