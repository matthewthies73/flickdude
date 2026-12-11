# Flick Dude

A streaming catalog app for **Vega OS (Fire TV)**. Metadata comes from TMDB, free playback from the
Internet Archive, and where-to-watch from TMDB / JustWatch providers. A small Cloudflare Worker sits between
the app and every outside service, so no API key ever ships in the app.

> This product uses the TMDB API but is not endorsed or certified by TMDB.

## Repository layout

| Folder | What it is |
|---|---|
| [`vega/`](vega/) | The Fire TV app (React Native 0.83 for Vega, TypeScript). Its own [README](vega/README.md) covers the design; [CLAUDE.md](vega/CLAUDE.md) is the working guide (focus rules, commands, file map). |
| [`worker/`](worker/) | Cloudflare Worker `flickdude-api`: TMDB proxy, curated home lanes, Internet Archive stream lookup, search, and the "Ask Flick Dude" agent. |

There is no root `package.json`: each folder installs and runs on its own.

## Demo

**Tour**

![Flick Dude tour](vega/assets/gifs/v1-Tour.gif)

**Playback**

![Flick Dude playback](vega/assets/gifs/v1-Playback.gif)

**Search**

![Flick Dude search](vega/assets/gifs/v1-Search.gif)

## Quick start

**App** (needs the Vega SDK, see `vega/README.md`):

```bash
cd vega
npm install
npm start               # Metro
npm run build:debug     # or "Debug build and run" in Vega Studio
npm test                # Jest; only files under test/ run
```

**Worker:**

```bash
cd worker
npm install
npm run dev             # http://localhost:8787, secrets in worker/.dev.vars
npm test                # vitest
npx wrangler secret put TMDB_TOKEN
npx wrangler secret put ANTHROPIC_API_KEY   # for Ask Flick Dude
npm run deploy
```

The app points at the deployed Worker (`API_BASE_URL` in `vega/src/config.ts`), so you can run the app
without running the Worker.

## Secrets

Nothing secret is committed. Worker secrets live in Cloudflare (production) or `worker/.dev.vars` (local, gitignored).
The curated-home script reads `TMDB_TOKEN` from `vega/.env` (gitignored).

## Version

The version and build number come from `vega/manifest.toml`. `npm run sync:version` (also run before builds)
copies them into the app so Settings can show them.
