// src/features/details/hooks/useTitleDetails.ts
import { queryOptions, useQuery } from '@tanstack/react-query';
import { getTitleDetails } from '../../../api/tmdb';
import { ApiError } from '../../../api/http';
import { keys } from '../../../lib/queryKeys';
import type { MediaType } from '../../../types/curation';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// One definition, shared by the screen and by prefetching, so they use the same cache entry.
export const titleQueryOptions = (mediaType: MediaType, id: number) =>
  queryOptions({
    queryKey: keys.title(mediaType, id),
    queryFn: () => getTitleDetails(mediaType, id),
    staleTime: ONE_DAY_MS, // matches the Worker's one-day cache
    retry: (failureCount, error) => {
      // A 4xx means the request itself is wrong (e.g. 404): retrying can't help.
      if (error instanceof ApiError && error.kind === 'http' && (error.status ?? 500) < 500) {
        return false;
      }
      return failureCount < 1; // network, timeout and 5xx get one retry
    },
  });

export function useTitleDetails(mediaType: MediaType, id: number) {
  return useQuery(titleQueryOptions(mediaType, id));
}
