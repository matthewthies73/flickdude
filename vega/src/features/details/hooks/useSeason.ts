// src/features/details/hooks/useSeason.ts
import { useQuery } from '@tanstack/react-query';
import { getSeason } from '../../../api/seasons';
import { keys } from '../../../lib/queryKeys';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function useSeason(tmdbId: number, season: number) {
  return useQuery({
    queryKey: keys.season(tmdbId, season),
    queryFn: () => getSeason(tmdbId, season),
    staleTime: ONE_DAY_MS, // matches the Worker's one-day cache
    retry: 1,
  });
}
