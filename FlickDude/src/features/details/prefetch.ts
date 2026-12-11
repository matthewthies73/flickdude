// src/features/details/prefetch.ts
// Warm up a title's Details while the user is still on its poster: after they rest on a card
// for a moment, fetch its details and the two big images (backdrop, logo). Opening it then
// shows the page at once, with no wait and no black gap. Failures are ignored: it is only
// an optimization, and Details loads normally without it.
import { Image } from 'react-native';
import { queryClient } from '../../lib/queryClient';
import type { MediaType } from '../../types/curation';
import { backdropUrl, logoUrl } from '../../utils/imageUrl';
import { titleQueryOptions } from './hooks/useTitleDetails';

const DWELL_MS = 350;
let timer: ReturnType<typeof setTimeout> | null = null;

export function prefetchTitleSoon(mediaType: MediaType, id: number): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    const options = titleQueryOptions(mediaType, id);
    queryClient
      .prefetchQuery(options)
      .then(() => {
        const data = queryClient.getQueryData(options.queryKey);
        if (!data) return;
        const uris = [backdropUrl(data.backdropPath), data.logo ? logoUrl(data.logo.path) : null];
        for (const uri of uris) {
          // Image.prefetch is not on every platform; skip quietly when it is missing.
          if (uri && typeof Image.prefetch === 'function') Image.prefetch(uri).catch(() => {});
        }
      })
      .catch(() => {});
  }, DWELL_MS);
}
