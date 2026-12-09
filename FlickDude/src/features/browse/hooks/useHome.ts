// src/features/browse/hooks/useHome.ts
// The only way screens get home data. Screens never call getScreen() directly.

import { useQuery } from '@tanstack/react-query';
import { homeQueryOptions } from '../homeQuery';

export function useHome() {
  return useQuery(homeQueryOptions);
}
