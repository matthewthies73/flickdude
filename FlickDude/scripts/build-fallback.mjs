#!/usr/bin/env node
// scripts/build-fallback.mjs
//
// Builds src/data/homeFallback.json from a short list of titles.
//   - Looks each title up on TMDB (by tmdbId if given, else by title + year)
//     and fills tmdbId, title, year and posterPath.
//   - For "free" lanes, checks the Internet Archive item has an .mp4 file.
//     If no archiveId is given, it searches archive.org and picks the most
//     downloaded match that has an .mp4 (flagged "auto" so you can check it).
//   - Items it can't make playable fall back to playback: { type: "providers" }.
//
// Usage (Node 18+, from the project root):
//   TMDB_TOKEN=<your TMDB API Read Access Token> \
//     node scripts/build-fallback.mjs [input.json] [output.json]
//
// Defaults: scripts/fallback-input.json -> src/data/homeFallback.json
//
// Input item fields:
//   title, year, mediaType ("movie" | "tv")   used to search TMDB
//   tmdbId      optional; skips the search when you already know the ID
//   archiveId   optional; archive.org identifier (the part after /details/)
//   noPoster    optional; forces posterPath: null to test the placeholder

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

function toLaneItem(result, item) {
  const date = result.release_date ?? result.first_air_date ?? '';
  return {
    tmdbId: result.id,
    mediaType: item.mediaType,
    title: result.title ?? result.name,
    year: date ? Number(date.slice(0, 4)) : null,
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

async function searchArchive(title, year) {
  const q = `title:("${title.replace(/"/g, '')}") AND mediatype:(movies)` + (year ? ` AND year:(${year})` : '');
  const params = new URLSearchParams({ q, rows: '5', output: 'json' });
  params.append('fl[]', 'identifier');
  params.append('sort[]', 'downloads desc');
  const data = await getJson(`https://archive.org/advancedsearch.php?${params}`);
  return (data.response?.docs ?? []).map(d => d.identifier);
}

async function resolveArchive(item) {
  if (item.archiveId) {
    return (await archiveHasMp4(item.archiveId))
      ? { id: item.archiveId, note: 'archive ok' }
      : { id: null, note: `archiveId "${item.archiveId}" has no .mp4 or doesn't exist` };
  }
  const candidates = await searchArchive(item.title, item.year);
  for (const id of candidates) {
    await sleep(DELAY_MS);
    if (await archiveHasMp4(id)) return { id, note: `archive AUTO: ${id} (check it)` };
  }
  return { id: null, note: 'no archive match with .mp4' };
}

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------

const input = JSON.parse(await readFile(INPUT, 'utf8'));
const report = [];
let failures = 0;
const lanes = [];

for (const lane of input.lanes) {
  const items = [];
  for (const item of lane.items) {
    await sleep(DELAY_MS);
    let result;
    try {
      result = await findOnTmdb(item);
    } catch (err) {
      result = null;
      report.push([lane.id, item.title, '-', '-', '-', `TMDB error: ${err.message}`]);
    }
    if (!result) {
      failures++;
      if (!report.some(r => r[1] === item.title)) {
        report.push([lane.id, item.title, '-', '-', '-', 'NOT FOUND on TMDB (skipped)']);
      }
      continue;
    }

    const laneItem = toLaneItem(result, item);
    let note = '';

    if (lane.type === 'free') {
      const archive = await resolveArchive(item);
      if (archive.id) laneItem.playback = { type: 'archive', id: archive.id };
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

console.log('\nlane            | title                               | year | tmdbId  | poster | note');
console.log('-'.repeat(110));
for (const [l, t, y, id, p, n] of report) {
  console.log(`${l.padEnd(15)} | ${t.slice(0, 35).padEnd(35)} | ${y.padEnd(4)} | ${id.padEnd(7)} | ${p.padEnd(6)} | ${n}`);
}
console.log(`\nWrote ${OUTPUT}: ${lanes.length} lanes, ${lanes.reduce((n, l) => n + l.items.length, 0)} items.`);
if (failures) {
  console.log(`${failures} item(s) not found on TMDB. Fix their title/year or add a tmdbId, then re-run.`);
  process.exitCode = 1;
}
