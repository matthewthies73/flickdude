// worker/test/reshape.spec.ts
import { describe, expect, it } from 'vitest';
import { reshape } from '../src/reshape';

const movie = {
  title: 'Triple 9',
  release_date: '2016-02-26',
  overview: 'Two cops…',
  runtime: 116,
  genres: [{ name: 'Action' }, { name: 'Crime' }],
  backdrop_path: '/b.jpg',
  poster_path: '/p.jpg',
  release_dates: {
    results: [
      { iso_3166_1: 'GB', release_dates: [{ type: 3, certification: '15' }] },
      {
        iso_3166_1: 'US',
        release_dates: [
          { type: 4, certification: 'NR' },
          { type: 3, certification: 'R' },
        ],
      },
    ],
  },
  images: {
    logos: [
      { file_path: '/de.png', iso_639_1: 'de', aspect_ratio: 3, vote_average: 9 },
      { file_path: '/en-low.png', iso_639_1: 'en', aspect_ratio: 4, vote_average: 1 },
      { file_path: '/en-best.png', iso_639_1: 'en', aspect_ratio: 5.5, vote_average: 5 },
      { file_path: '/en.svg', iso_639_1: 'en', aspect_ratio: 2, vote_average: 10 },
    ],
  },
  credits: {
    cast: Array.from({ length: 20 }, (_, i) => ({ name: `Actor ${i}`, character: null, profile_path: null })),
    crew: [
      { job: 'Director', name: 'John Hillcoat' },
      { job: 'Screenplay', name: 'Matt Cook' },
      { job: 'Writer', name: 'Matt Cook' }, // same person twice: listed once
      { job: 'Gaffer', name: 'Someone Else' },
    ],
  },
  recommendations: {
    results: [
      { id: 1, title: 'Has backdrop', release_date: '2012-01-01', backdrop_path: '/r1.jpg' },
      { id: 2, title: 'No backdrop', backdrop_path: null },
      ...Array.from({ length: 12 }, (_, i) => ({ id: 10 + i, title: `R${i}`, backdrop_path: `/x${i}.jpg` })),
    ],
  },
};

describe('reshape movie details', () => {
  const d = reshape('movie', 1, movie);

  it('picks the US theatrical certification', () => expect(d.certification).toBe('R'));
  it('picks the best English PNG logo, never an SVG', () =>
    expect(d.logo).toEqual({ path: '/en-best.png', aspectRatio: 5.5 }));
  it('lists crew once each, by role', () => {
    expect(d.directors).toEqual(['John Hillcoat']);
    expect(d.writers).toEqual(['Matt Cook']);
    expect(d.creators).toEqual([]);
  });
  it('caps cast at 15', () => expect(d.cast).toHaveLength(15));
  it('keeps recommendations with a backdrop, at most 8', () => {
    expect(d.recommendations).toHaveLength(8);
    expect(d.recommendations[0]).toEqual({
      tmdbId: 1,
      mediaType: 'movie',
      title: 'Has backdrop',
      year: 2012,
      backdropPath: '/r1.jpg',
    });
    expect(d.recommendations.map(r => r.tmdbId)).not.toContain(2);
  });
});

describe('reshape providers', () => {
  const withProviders = (us: unknown) => reshape('movie', 1, { 'watch/providers': { results: { US: us, GB: { flatrate: [{ provider_id: 9, provider_name: 'UK Only' }] } } } });

  it('groups US providers, sorts by priority, merges free + ads without duplicates', () => {
    const d = withProviders({
      link: 'https://www.themoviedb.org/movie/1/watch?locale=US',
      flatrate: [
        { provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg', display_priority: 3 },
        { provider_id: 15, provider_name: 'Hulu', logo_path: '/h.jpg', display_priority: 1 },
      ],
      free: [{ provider_id: 300, provider_name: 'Pluto TV', logo_path: '/p.jpg', display_priority: 5 }],
      ads: [
        { provider_id: 300, provider_name: 'Pluto TV', logo_path: '/p.jpg', display_priority: 5 },
        { provider_id: 73, provider_name: 'Tubi TV', logo_path: null, display_priority: 4 },
      ],
      rent: [{ provider_id: 2, provider_name: 'Apple TV', logo_path: '/a.jpg', display_priority: 2 }],
    }).providers;
    expect(d.region).toBe('US');
    expect(d.link).toBe('https://www.themoviedb.org/movie/1/watch?locale=US');
    expect(d.stream.map(p => p.name)).toEqual(['Hulu', 'Netflix']);
    expect(d.free.map(p => p.name)).toEqual(['Tubi TV', 'Pluto TV']);
    expect(d.free[0]).toEqual({ id: 73, name: 'Tubi TV', logoPath: null });
    expect(d.rent.map(p => p.name)).toEqual(['Apple TV']);
    expect(d.buy).toEqual([]);
  });

  it('ignores other regions and junk; empty when there is nothing', () => {
    expect(reshape('movie', 1, {}).providers).toEqual({ region: 'US', link: null, stream: [], free: [], rent: [], buy: [] });
    const d = withProviders({ flatrate: [{ provider_id: 0, provider_name: 'Bad' }, { provider_id: 5 }, null] }).providers;
    expect(d.stream).toEqual([]); // and the GB-only provider never leaks in
  });
});

describe('reshape tv details', () => {
  it('uses content_ratings and created_by', () => {
    const d = reshape('tv', 5, {
      name: 'Show',
      first_air_date: '2020-01-01',
      content_ratings: { results: [{ iso_3166_1: 'US', rating: 'TV-MA' }] },
      created_by: [{ name: 'Creator One' }],
      credits: { cast: [], crew: [{ job: 'Director', name: 'Ignored For TV' }] },
    });
    expect(d.certification).toBe('TV-MA');
    expect(d.creators).toEqual(['Creator One']);
    expect(d.directors).toEqual([]);
  });

  it('copes with a bare payload', () => {
    const d = reshape('movie', 9, {});
    expect(d).toMatchObject({ certification: null, logo: null, directors: [], writers: [], recommendations: [] });
  });
});
