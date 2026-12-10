// src/features/player/hooks/useArchiveStream.ts
import { useQuery } from '@tanstack/react-query';
import { getArchiveStream } from '../../../api/archive';
import { ApiError } from '../../../api/http';
import { keys } from '../../../lib/queryKeys';

const HALF_HOUR_MS = 30 * 60 * 1000;

export function useArchiveStream(archiveId: string) {
  return useQuery({
    queryKey: keys.archive(archiveId),
    queryFn: () => getArchiveStream(archiveId),
    // The Worker caches for an hour (servers move), so don't hold it longer here.
    staleTime: HALF_HOUR_MS,
    retry: (failureCount, error) => {
      // 404 = no playable video for this item; retrying can't help.
      if (error instanceof ApiError && error.kind === 'http' && (error.status ?? 500) < 500) {
        return false;
      }
      return failureCount < 1;
    },
  });
}
