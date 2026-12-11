// worker/src/seasons.ts
// One season of a TV show for the Details "Episodes" tab, shaped from TMDB's
// /tv/<id>/season/<n>. Free playback is opt-in per episode: src/data/episodes.json maps
//   "<tmdbId>": { "<season>": { "<episode>": "<archive.org identifier>" } }
// An episode with no entry there is listed but not playable in the app (archiveId: null).

export type Episode = {
  number: number;
  name: string;
  overview: string;
  runtimeMinutes: number | null;
  /** TMDB image path, e.g. "/abc.jpg" */
  stillPath: string | null;
  /** ISO date, e.g. "2008-01-20" */
  airDate: string | null;
  /** Internet Archive item to stream, or null when there is no free copy. */
  archiveId: string | null;
};

export type Season = {
  schemaVersion: 1;
  tmdbId: number;
  season: number;
  name: string;
  episodes: Episode[];
};

/** tmdbId -> season -> episode -> archive id. */
export type EpisodeMap = Record<string, Record<string, Record<string, string>>>;

const MAX_OVERVIEW = 400;

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const posInt = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : null);

export function shapeSeason(tmdbId: number, season: number, raw: any, map: EpisodeMap): Season {
  const list: any[] = Array.isArray(raw?.episodes) ? raw.episodes : [];
  const archive = map[String(tmdbId)]?.[String(season)] ?? {};

  const episodes: Episode[] = [];
  for (const e of list) {
    const number = posInt(e?.episode_number);
    if (number === null) continue;
    const overview = str(e?.overview) ?? '';
    episodes.push({
      number,
      name: str(e?.name) ?? `Episode ${number}`,
      overview: overview.length > MAX_OVERVIEW ? `${overview.slice(0, MAX_OVERVIEW - 1)}…` : overview,
      runtimeMinutes: posInt(e?.runtime),
      stillPath: str(e?.still_path),
      airDate: str(e?.air_date),
      archiveId: archive[String(number)] ?? null,
    });
  }
  episodes.sort((a, b) => a.number - b.number);

  return { schemaVersion: 1, tmdbId, season, name: str(raw?.name) ?? `Season ${season}`, episodes };
}
