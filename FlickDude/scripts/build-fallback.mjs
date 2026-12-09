#!/usr/bin/env node
// scripts/build-fallback.mjs
//
// Builds src/data/homeFallback.json (the home screen the app ships with)
// from scripts/fallback-input.json.
//
// Usage (Node 20+, from FlickDude/):
//   node --env-file=.env scripts/build-fallback.mjs [input.json] [output.json]
// .env must contain TMDB_TOKEN=<your TMDB API Read Access Token> (it is gitignored).
//
// Each lane in the input has an id, title, type (manual | rule | free), a limit
// and a source:
//   manual   typed titles: { title, year, mediaType, [tmdbId], [archiveId], [noPoster] }
//   tmdb     one TMDB list or discover request: { mediaType, endpoint, [params] }
//   archive  an Internet Archive collection: { mediaType, collection, [candidates] }
//            popular items are matched to TMDB by title and year
//
// Every title is matched on TMDB. "free" lanes also need an .mp4 on archive.org:
// a hand-picked free title without one falls back to playback: { type: "providers" },
// an archive-driven lane drops it. Items the script picked on its own are flagged
// "archive AUTO (check it)" in the report: open archive.org/details/<id> to confirm.
// Exit code is 1 if anything could not be built (see the report).

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const INPUT = process.argv[2] ?? 'scripts/fallback-input.json';
const OUTPUT = process.argv[3] ?? 'src/data/homeFallback.json';
const TOKEN = process.env.TMDB_TOKEN;
const TMDB = 'https://api.themoviedb.org/3';
const DELAY_MS = 250; // be polite to both APIs

if (!TOKEN) {
  console.error('Set TMDB_TOKEN to your TMDB API Read Access Token.');
  process.exit(1);
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

// ---------------------------------------------------------------------------
// TMDB
// ---------------------------------------------------------------------------

const tmdb = path =>
  getJson(`${TMDB}${path}`, {
    Authorization: `Bearer ${TOKEN}`,
    accept: 'application/json',
  });

async function findOnTmdb(item) {
  if (item.tmdbId) return tmdb(`/${item.mediaType}/${item.tmdbId}?language=en-US`);

  const params = new URLSearchParams({ query: item.title, language: 'en-US' });
  if (item.year) {
    params.set(item.mediaType === 'tv' ? 'first_air_date_year' : 'primary_release_year', String(item.year));
  }
  const data = await tmdb(`/search/${item.mediaType}?${params}`);
  return data.results?.[0] ?? null;
}

function yearOf(result) {
  const date = result.release_date ?? result.first_air_date ?? '';
  return date ? Number(date.slice(0, 4)) : null;
}

function toLaneItem(result, item) {
  const date = result.release_date ?? result.first_air_date ?? '';
  return {
    tmdbId: result.id,
    mediaType: item.mediaType,
    title: result.title ?? result.name,
    year: yearOf(result),
    posterPath: item.noPoster ? null : result.poster_path ?? null,
    playback: { type: 'providers' },
  };
}

// ---------------------------------------------------------------------------
// Internet Archive
// ---------------------------------------------------------------------------

async function archiveHasMp4(identifier) {
  try {
    const meta = await getJson(`https://archive.org/metadata/${encodeURIComponent(identifier)}`);
    return Array.isArray(meta.files) && meta.files.some(f => /\.mp4$/i.test(f.name));
  } catch {
    return false;
  }
}

// Lowercase, strip accents and punctuation: "Dr. Caligari!" -> "dr caligari"
const norm = s =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// Same movie? Equal, or one title contains the other (at least 5 characters,
// so "It" can't match everything).
function isSameTitle(a, b) {
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.length >= 5 && long.includes(short);
}

// Archive fields can be a string or an array.
const first = v => (Array.isArray(v) ? v[0] : v);
const archiveTitle = doc => String(first(doc.title) ?? '');
const archiveYear = doc => {
  const y = Number(String(first(doc.year) ?? '').slice(0, 4));
  return Number.isInteger(y) && y > 1800 ? y : null;
};

// "Nosferatu (1922) [restored]" -> "Nosferatu"
const cleanTitle = t => t.replace(/[(\[].*?[)\]]/g, ' ').replace(/\s+/g, ' ').trim();

async function searchArchive(title, year) {
  const q = `title:("${title.replace(/"/g, '')}") AND mediatype:(movies)` + (year ? ` AND year:(${year})` : '');
  const params = new URLSearchParams({ q, rows: '8', output: 'json' });
  params.append('fl[]', 'identifier');
  params.append('fl[]', 'title');
  params.append('sort[]', 'downloads desc');
  const data = await getJson(`https://archive.org/advancedsearch.php?${params}`);
  return data.response?.docs ?? [];
}

// Popular items from one Archive collection, most downloaded first.
async function searchCollection(collection, rows) {
  const params = new URLSearchParams({
    q: `collection:(${collection}) AND mediatype:(movies)`,
    rows: String(rows),
    output: 'json',
  });
  params.append('fl[]', 'identifier');
  params.append('fl[]', 'title');
  params.append('fl[]', 'year');
  params.append('sort[]', 'downloads desc');
  const data = await getJson(`https://archive.org/advancedsearch.php?${params}`);
  return data.response?.docs ?? [];
}

async function resolveArchive(item) {
  if (item.archiveId) {
    return (await archiveHasMp4(item.archiveId))
      ? { id: item.archiveId, note: 'archive ok' }
      : { id: null, note: `archiveId "${item.archiveId}" has no .mp4 or doesn't exist` };
  }
  const docs = await searchArchive(item.title, item.year);
  for (const doc of docs) {
    if (!isSameTitle(archiveTitle(doc), item.title)) continue; // wrong movie: skip it
    await sleep(DELAY_MS);
    if (await archiveHasMp4(doc.identifier)) {
      return { id: doc.identifier, note: `archive AUTO: ${doc.identifier} (check it)` };
    }
  }
  return { id: null, note: 'no archive match with .mp4' };
}

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------
// A source turns a lane's `source` block into a list of entries:
//   { result, item }
//   result = a TMDB result object (id, title/name, release date, poster_path)
//   item   = per-title options: mediaType (required), title and year (used for
//            the Archive search), plus optional archiveId and noPoster.
// Everything after this point (dedupe, limit, Archive check, output) is shared
// by all source kinds.

const report = [];
let failures = 0;

const sources = {
  // Typed titles: look each one up on TMDB.
  async manual(lane) {
    const entries = [];
    for (const item of lane.source.items) {
      await sleep(DELAY_MS);
      let result = null;
      let problem = 'NOT FOUND on TMDB (skipped)';
      try {
        result = await findOnTmdb(item);
      } catch (err) {
        problem = `TMDB error: ${err.message}`;
      }
      if (!result) {
        failures++;
        report.push([lane.id, item.title, '-', '-', '-', problem]);
        continue;
      }
      entries.push({ result, item });
    }
    return entries;
  },

  // Step 2
  // One TMDB list or discover request, e.g. /trending/movie/week or /discover/movie.
  async tmdb(lane) {
    const { endpoint, mediaType, params = {} } = lane.source;

    await sleep(DELAY_MS);
    const query = new URLSearchParams({
      language: 'en-US',
      include_adult: 'false',
      ...params, // the lane's own params win over these defaults
    });
    const data = await tmdb(`${endpoint}?${query}`);
    const results = Array.isArray(data.results) ? data.results : [];

    return results
      .filter((result) => result.poster_path) // a poster-less card looks broken in a list
      .map((result) => ({
        result,
        item: { mediaType, title: result.title ?? result.name, year: yearOf(result) },
      }));
  },
  
  // Archive-first: take popular items from a collection, match each to TMDB.
  async archive(lane) {
    const { collection, mediaType = 'movie', candidates = 80 } = lane.source;
    if (!/^[A-Za-z0-9_.-]+$/.test(collection ?? '')) {
      throw new Error(`bad collection id "${collection}"`);
    }
    const limit = lane.limit ?? 20;

    const docs = await searchCollection(collection, candidates);
    if (docs.length === 0) {
      throw new Error(`no items in collection "${collection}" (check the id)`);
    }

    const entries = [];
    let checked = 0;
    for (const doc of docs) {
      // The .mp4 check (shared loop) drops some, so match 2x what we need, then stop.
      if (entries.length >= limit * 2) break;
      checked++;

      const year = archiveYear(doc);
      if (!year) continue; // without a year the TMDB match is a guess: skip

      await sleep(DELAY_MS);
      let result = null;
      try {
        result = await findOnTmdb({ mediaType, title: cleanTitle(archiveTitle(doc)), year });
      } catch {
        continue;
      }
      if (!result || !result.poster_path) continue;
      if (!isSameTitle(archiveTitle(doc), result.title ?? result.name)) continue;

      entries.push({
        result,
        item: {
          mediaType,
          title: result.title ?? result.name,
          year: yearOf(result),
          archiveId: doc.identifier, // known, so the shared loop only checks it has an .mp4
        },
      });
    }

    report.push([lane.id, '(search)', '-', '-', '-', `${checked} archive items checked, ${entries.length} matched on TMDB`]);
    return entries;
  },
};

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------

const input = JSON.parse(await readFile(INPUT, 'utf8'));
const lanes = [];

for (const lane of input.lanes) {
  const kind = lane.source?.kind;
  const handler = sources[kind];
  if (!handler) {
    failures++;
    report.push([lane.id, '(lane)', '-', '-', '-', `unknown source kind "${kind}"`]);
    continue;
  }

  // One broken lane must not stop the other lanes.
  let entries;
  try {
    entries = await handler(lane);
  } catch (err) {
    failures++;
    report.push([lane.id, '(lane)', '-', '-', '-', `source failed: ${err.message}`]);
    continue;
  }

  const limit = lane.limit ?? 20;
  // Archive-driven free lanes only keep items we can actually play.
  const requirePlayable = lane.type === 'free' && kind === 'archive';
  const seen = new Set();
  const items = [];

  for (const { result, item } of entries) {
    if (items.length >= limit) break;
    if (seen.has(result.id)) continue; // no repeats inside a lane
    seen.add(result.id);

    const laneItem = toLaneItem(result, item);
    let note = '';

    if (lane.type === 'free') {
      const archive = await resolveArchive(item);
      if (archive.id) {
        laneItem.playback = { type: 'archive', id: archive.id };
      } else if (requirePlayable) {
        report.push([lane.id, laneItem.title, String(laneItem.year ?? '-'), String(laneItem.tmdbId), '-', `dropped: ${archive.note}`]);
        continue;
      }
      note = archive.note;
    }
    if (item.noPoster) note = [note, 'poster removed on purpose'].filter(Boolean).join('; ');

    items.push(laneItem);
    report.push([
      lane.id,
      laneItem.title,
      String(laneItem.year ?? '-'),
      String(laneItem.tmdbId),
      laneItem.posterPath ? 'yes' : 'no',
      note,
    ]);
  }

  if (items.length > 0) {
    lanes.push({ id: lane.id, slug: lane.slug ?? lane.id, title: lane.title, type: lane.type, items });
  }
}

const now = new Date();
const home = {
  schemaVersion: 1,
  version: `fallback-${now.toISOString().slice(0, 10)}`,
  publishedAt: now.toISOString(),
  lanes,
};

await mkdir(dirname(OUTPUT), { recursive: true });
await writeFile(OUTPUT, JSON.stringify(home, null, 2) + '\n');

console.log('\nlane               | title                               | year | tmdbId  | poster | note');
console.log('-'.repeat(115));
for (const [l, t, y, id, p, n] of report) {
  console.log(`${l.padEnd(18)} | ${t.slice(0, 35).padEnd(35)} | ${y.padEnd(4)} | ${id.padEnd(7)} | ${p.padEnd(6)} | ${n}`);
}

console.log('\nlane               | items');
for (const l of lanes) console.log(`${l.id.padEnd(18)} | ${l.items.length}`);
console.log(`\nWrote ${OUTPUT}: ${lanes.length} lanes, ${lanes.reduce((n, l) => n + l.items.length, 0)} items.`);
if (failures) {
  console.log(`${failures} problem(s) above. Fix titles/years or add a tmdbId, then re-run.`);
  process.exitCode = 1;
}