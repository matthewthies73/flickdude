#!/usr/bin/env node
// scripts/sync-curated.mjs
//
// Copies the hand-picked and Archive lanes (everything that isn't a live TMDB
// "rule" lane) from src/data/homeFallback.json into the Worker's bundle,
// worker/src/data/curated.json. Run it after build-fallback.mjs, then deploy
// the Worker (cd ../worker && npx wrangler deploy).
//
// Usage (from FlickDude/): node scripts/sync-curated.mjs

import { readFile, writeFile } from 'node:fs/promises';

const SOURCE = 'src/data/homeFallback.json';
const TARGET = '../worker/src/data/curated.json';

const home = JSON.parse(await readFile(SOURCE, 'utf8'));
const lanes = home.lanes.filter(lane => lane.type !== 'rule');

if (lanes.length === 0) {
  console.error(`No curated lanes found in ${SOURCE}.`);
  process.exit(1);
}

const curated = { version: home.version, publishedAt: home.publishedAt, lanes };
await writeFile(TARGET, JSON.stringify(curated, null, 2) + '\n');

for (const lane of lanes) console.log(`${lane.id.padEnd(20)} ${lane.items.length} items`);
console.log(`\nWrote ${TARGET} from ${home.version}. Deploy the Worker to publish it.`);
