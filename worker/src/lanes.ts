// worker/src/lanes.ts
// The lane registry: WHAT each lane is. Where a lane appears, and in what
// order, is decided in screens.ts, so one lane can be reused on several screens.
//
// Two separate ideas:
//   type    what kind of lane it is. Goes to the app as `type`.
//   source  where its items come from. Only the Worker cares.
//
// To add a new lane TYPE: add it to LaneType (the app ignores types it can't
// render yet). To add a new SOURCE: add a variant to LaneSource, then handle it
// in build.ts (TypeScript flags the missing case).

import type { MediaType } from './types';

export type LaneType = 'manual' | 'rule' | 'free';

// One TMDB list or discover request, fetched live and edge-cached.
export type TmdbSource = {
  kind: 'tmdb';
  mediaType: MediaType;
  endpoint: string; // e.g. '/trending/movie/week' or '/discover/movie'
  params?: Record<string, string>;
};

// Hand-picked or Archive-matched items, resolved ahead of time by
// FlickDude/scripts/build-fallback.mjs and bundled in data/curated.json.
// The Worker can't resolve these itself: matching needs ~100 requests per lane.
export type CuratedSource = { kind: 'curated' };

export type LaneSource = TmdbSource | CuratedSource;

export type LaneDefinition = {
  /** Unique. Lowercase words joined by hyphens (the app validates this). */
  id: string;
  /** Defaults to the id. */
  slug?: string;
  title: string;
  type: LaneType;
  /** The most items this lane offers. */
  limit: number;
  source: LaneSource;
};

export const LANES: LaneDefinition[] = [
  {
    id: 'free-classics',
    title: 'Watch Free Now',
    type: 'free',
    limit: 20,
    source: { kind: 'curated' },
  },
  {
    id: 'free-scifi-horror',
    title: 'Free Sci-Fi and Horror',
    type: 'free',
    limit: 30,
    source: { kind: 'curated' },
  },
  {
    id: 'free-feature-films',
    title: 'Free Feature Films',
    type: 'free',
    limit: 40,
    source: { kind: 'curated' },
  },
  {
    id: 'staff-picks',
    title: 'Staff Picks',
    type: 'manual',
    limit: 20,
    source: { kind: 'curated' },
  },
  {
    id: 'great-tv',
    title: 'Great TV',
    type: 'manual',
    limit: 20,
    source: { kind: 'curated' },
  },
  {
    id: 'trending-movies',
    title: 'Trending Movies',
    type: 'rule',
    limit: 20,
    source: { kind: 'tmdb', mediaType: 'movie', endpoint: '/trending/movie/week' },
  },
  {
    id: 'trending-tv',
    title: 'Trending TV',
    type: 'rule',
    limit: 20,
    source: { kind: 'tmdb', mediaType: 'tv', endpoint: '/trending/tv/week' },
  },
  {
    id: 'top-rated-movies',
    title: 'Top Rated Movies',
    type: 'rule',
    limit: 20,
    source: {
      kind: 'tmdb',
      mediaType: 'movie',
      endpoint: '/discover/movie',
      params: {
        'sort_by': 'vote_average.desc',
        'vote_count.gte': '5000',
      },
    },
  },
  {
    id: 'scifi',
    title: 'Sci-Fi Favorites',
    type: 'rule',
    limit: 20,
    source: {
      kind: 'tmdb',
      mediaType: 'movie',
      endpoint: '/discover/movie',
      params: {
        'with_genres': '878',
        'sort_by': 'vote_average.desc',
        'vote_count.gte': '3000',
      },
    },
  },
  {
    id: 'horror',
    title: 'Horror Night',
    type: 'rule',
    limit: 20,
    source: {
      kind: 'tmdb',
      mediaType: 'movie',
      endpoint: '/discover/movie',
      params: {
        'with_genres': '27',
        'sort_by': 'vote_average.desc',
        'vote_count.gte': '2000',
      },
    },
  },
  {
    id: 'comedy',
    title: 'Comedy Hits',
    type: 'rule',
    limit: 20,
    source: {
      kind: 'tmdb',
      mediaType: 'movie',
      endpoint: '/discover/movie',
      params: {
        'with_genres': '35',
        'without_genres': '18,80,16',
        'sort_by': 'vote_average.desc',
        'vote_count.gte': '3000',
        'vote_average.gte': '7.3',
      },
    },
  },
  {
    id: 'animation',
    title: 'Animation',
    type: 'rule',
    limit: 20,
    source: {
      kind: 'tmdb',
      mediaType: 'movie',
      endpoint: '/discover/movie',
      params: {
        'with_genres': '16',
        'sort_by': 'vote_average.desc',
        'vote_count.gte': '2000',
      },
    },
  },
  {
    id: 'documentaries',
    title: 'Documentaries',
    type: 'rule',
    limit: 20,
    source: {
      kind: 'tmdb',
      mediaType: 'movie',
      endpoint: '/discover/movie',
      params: {
        'with_genres': '99',
        'without_genres': '10402',
        'sort_by': 'vote_average.desc',
        'vote_count.gte': '500',
      },
    },
  },
  {
    id: 'action-80s',
    title: '80s Action',
    type: 'rule',
    limit: 20,
    source: {
      kind: 'tmdb',
      mediaType: 'movie',
      endpoint: '/discover/movie',
      params: {
        'with_genres': '28',
        'primary_release_date.gte': '1980-01-01',
        'primary_release_date.lte': '1989-12-31',
        'sort_by': 'vote_count.desc',
      },
    },
  },
  {
    id: 'tv-scifi-fantasy',
    title: 'Sci-Fi and Fantasy Series',
    type: 'rule',
    limit: 20,
    source: {
      kind: 'tmdb',
      mediaType: 'tv',
      endpoint: '/discover/tv',
      params: {
        'with_genres': '10765',
        'with_original_language': 'en',
        'sort_by': 'vote_average.desc',
        'vote_count.gte': '2000',
        'without_genres': '16',
      },
    },
  },
];

export const LANE_BY_ID: ReadonlyMap<string, LaneDefinition> = new Map(
  LANES.map(lane => [lane.id, lane]),
);
