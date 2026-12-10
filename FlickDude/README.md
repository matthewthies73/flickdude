# FlickDude

A Starz/Prime-style catalog app for **Vega OS (Fire TV)**. It aggregates and curates from free metadata and playback
services: metadata from [TMDB](https://www.themoviedb.org/), where-to-watch from Watchmode / TMDB providers (planned),
and free playback from the [Internet Archive](https://archive.org/). Free titles get a **Play** button; other titles link out.

> This product uses the TMDB API but is not endorsed or certified by TMDB.

## Status

| Area | State |
|---|---|
| Browse screen with curated lanes (Worker, bundled fallback) | working |
| Brand header with Worker-supplied tagline | working |
| Details screen (Starz-style: backdrop, logo, cast & crew, similar titles) | working |
| Navigation (Browse > Details > Back, focus restored) | working |
| Splash and bootstrap (prefetches home) | working |
| Cloudflare Worker `flickdude-api` (title and `/v1/screens/<home\|movies\|series>` routes) | deployed, app uses it |
| Fallback home (15 lanes, 20-40 items each) | built, review the report |
| Provider buttons (Watchmode) | planned |
| Player (Internet Archive MP4) | planned |
| Continue Watching, Resume, My List (Zustand + MMKV) | built, untested on device |
| Settings | planned |
| Automated tests (plan written) | started: app App/Bootstrap specs, Worker reshape/routes/screens specs |

## Architecture

```
Fire TV app (FlickDude/)                      Cloudflare Worker (worker/)             External
-----------------------                       ---------------------------             --------
Browse  --useHome-->  GET /v1/screens/home    (bundled fallback JSON if that fails)
Details --useTitleDetails--> GET /v1/title/:mediaType/:id --> TMDB (token lives here; also returns US watch providers)
Player  --useArchiveStream--> GET /v1/archive/:id/stream --> archive.org metadata (picks the MP4)
Player  (planned) ------------------------------------------------------------------> archive.org
```

- **App:** React Native 0.83 for Vega, TypeScript, TanStack Query v5 for server data, Zod 4 for every external payload,
  Zustand (persisted to MMKV) for user data. Focus state and the player stay local to components.
- **Worker:** holds the TMDB token, validates input, reshapes TMDB's response into a small contract and edge-caches it for a day.
- **Rule:** the app bundle never contains an API key.

## Repository layout

```
FlickDude/                 Vega app
  index.js                 registers the app (named import of App)
  manifest.toml            Vega package manifest
  scripts/                 build-fallback.mjs + fallback-input.json, sync-curated.mjs (copies curated lanes to the Worker)
  src/
    App.tsx                providers + navigation
    api/                   http.ts, tmdb.ts, curation.ts
    bootstrap/             splash manager and startup prefetch
    components/            shared UI (FocusableButton, BrandHeader)
    data/homeFallback.json generated, do not edit by hand
    features/browse/       BrowseScreen, ContentRow, PosterCard, useHome
    features/details/      DetailsScreen, tabs, CastCrewPanel, AlsoWatchedPanel, useTitleDetails
    features/player/       PlayerScreen (Vega W3C media player), useArchiveStream
    lib/                   queryClient, queryKeys
    navigation/            RootNavigator, param types
    theme/                 layout.ts (px() scaling, safe area), colors.ts, fonts.ts
    types/                 Zod schemas (curation, tmdb)
    utils/imageUrl.ts      TMDB image URL builders
  test/                    jest tests and mocks
worker/                    Cloudflare Worker
  src/index.ts             router
  src/reshape.ts           TMDB response -> app contract
  src/lanes.ts             lane registry (what a lane is)
  src/screens.ts           which lanes each screen shows, and their order
  src/build.ts             builds a screen from live TMDB and curated lanes
  src/data/curated.json    Archive-matched lanes, synced from the app's scripts
  test/                    vitest tests
```

## Prerequisites

- macOS with the **Vega SDK** and Vega Studio, and a Fire TV device (or the Vega Virtual Device)
- Node.js 20 or newer
- A TMDB account and **API Read Access Token** (the long token starting with `eyJ`, not the short API key)
- A Cloudflare account (free tier is enough) for the Worker

## Setup

### 1. Worker

```bash
cd worker
npm install
printf 'TMDB_TOKEN=your_read_access_token\n' > .dev.vars   # gitignored
npx wrangler types
npm run dev                                                  # http://localhost:8787
curl -s localhost:8787/v1/title/movie/27205                  # Inception
```

Deploy:

```bash
npx wrangler secret put TMDB_TOKEN
npx wrangler deploy
```

Put the printed URL in `FlickDude/src/config.ts` as `API_BASE_URL`.

### 2. App

```bash
cd FlickDude
npm install
npx tsc --noEmit
```

Then build and run from Vega Studio ("Debug build and run") on the device or the Virtual Device.
You can also run `npm run build:debug`.

### 3. Regenerate the fallback home (optional)

The app ships with `src/data/homeFallback.json`, built from `scripts/fallback-input.json`.

```bash
cd FlickDude
echo 'TMDB_TOKEN=your_read_access_token' > .env      # gitignored
node --env-file=.env scripts/build-fallback.mjs
```

Useful flags: `--only free-classics,scifi` rebuilds just those lanes (the rest are kept from the existing file) and
`--fresh` ignores the 24-hour response cache in `.tmp/cache`.

The script looks every title up on TMDB and, for free lanes, checks that the Internet Archive item has an `.mp4`.
Rows marked **archive AUTO (check it)** were picked automatically: open `https://archive.org/details/<id>` to confirm.

## Development notes

- **Sizes:** Fire TV reports a 960x540 window at scale 2. Write sizes for a 1920x1080 design and wrap them in `px()`.
- **Focus:** `hasTVPreferredFocus` only works on first mount, so Browse restores focus itself after Back. See `CLAUDE.md`.
- **Lint and types:** `npm run lint`, `npx tsc --noEmit`.
- **Tests:** `npm test` (jest) in `FlickDude/`; only files under a `test/` folder run. Run one file with
  `npx jest test/Bootstrap.spec.tsx`. Worker: `npm test` (vitest) in `worker/`. The full test plan is in the docs below.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Build fails in `node_modules/zod` with "Export namespace should be first transformed" | Install `@babel/plugin-transform-export-namespace-from@^7` and list it in `babel.config.js` (it's already there) |
| `npm install` ERESOLVE for a `@babel/*` plugin | Pin it to `@^7`; Babel 8 conflicts with RN 0.83's Babel 7 |
| App stays on the splash, then crashes (ANR) | The root component failed to render. Check `index.js` uses `import { App } from './src/App'` |
| `MODULE_NOT_FOUND` for `scripts/build-fallback.mjs` | Run it from `FlickDude/`, where `scripts/` lives |
| Details shows "Couldn't load details." | The device can't reach the Worker, or the Worker returned an error; test the URL with `curl` |
| Layout looks twice as big | A size is missing its `px()` wrapper |

## Documentation

- [VegaTV App Architecture](https://claude.ai/artifact/WF9cVuwYPuz4HudRUdHh8F)
- [VegaTV App Test Plan](https://claude.ai/artifact/YCprhBEdcRiaNCW92a7uSf)
- [Swimlane Curation Service Plan](https://claude.ai/artifact/RCmJC32sxZUxw1f65wBsPd)
- `CLAUDE.md`: working agreement and gotchas for Claude Code

## Security

Never commit `.dev.vars`, `.env` or any token. The TMDB token exists only in `worker/.dev.vars` (local) and as a Cloudflare
secret (production). If a token is ever exposed, regenerate it in TMDB and run `wrangler secret put TMDB_TOKEN` again.

## License

Apache License 2.0. See [LICENSE](LICENSE).
