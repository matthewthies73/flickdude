# CLAUDE.md

Guidance for Claude when working in this repository. Read it fully before answering anything.

## How to work with this user (most important)

- **The user hand-codes this project to learn.** Do NOT write or edit source files unless they explicitly ask
  ("show me how to...", "give me the code for...", "I'm stuck"). Otherwise give guidance: structure, reasoning,
  commands, trade-offs. When code is asked for, give exactly the step requested, not the following ones.
- Give code as snippets in chat with a short "why it's written this way". Don't apply it to files yourself unless asked.
- Explain decisions in terms of what it means for a TV app on this hardware. Keep answers scannable.
- Don't assume a package exists on Vega: check that it's on Amazon's supported list before recommending it.
- Use the user's own words for files and concepts (lane, swimlane, curation, fallback).

## What this is

**FlickDude** is a Starz/Prime-style catalog app for **Vega OS (Fire TV, "VegaTV") only**. It is not for iOS, Android or
tvOS. Metadata is from TMDB, where-to-watch (later) from Watchmode / TMDB providers, and free playback from the
Internet Archive. Free titles get a Play button; other titles link out.

Repo (`~/work/flickdude`):

```
vega/        the Vega app (React Native 0.83, TypeScript)
worker/      Cloudflare Worker `flickdude-api` (TMDB proxy, later curation)
```

Deployed API: `https://flickdude-api.matthewthies73.workers.dev` (public, no secrets). It is set in `vega/src/config.ts`.

## Platform facts (verified on a real Fire TV)

- RN **0.83.0**, React 19.2, TypeScript 5.8.3, Zod **4**, TanStack Query **v5**, Node >= 20.
- Import Vega packages from `@amazon-devices/...` (e.g. `@amazon-devices/react-native-kepler`,
  `@amazon-devices/react-navigation__stack`, `@amazon-devices/react-native-screens`). Never `@react-navigation/*`.
- Layout units: `Dimensions.get('window')` is **960x540, scale 2** on Fire TV. All sizes are written in 1920x1080
  "design px" and **must go through `px()`** from `src/theme/layout.ts`. Colors, `flex`, percentages and scale
  transforms don't. Safe area: `SAFE_X` / `SAFE_Y`.
- Playback will use `@amazon-devices/react-native-w3cmedia` (VideoPlayer needs `initialize()` before `src`/`play`; the app
  draws its own controls). Not `react-native-video`.
- The Vega splash does not render on the Vega Virtual Device; test it on hardware.
- Device RAM is small (about 1 GB total, roughly 450 MB available in a crash report). Keep images small.
- **Virtualization decision:** the user will use the **Vega Carousel** component to virtualize and manage memory for many lanes and
  items. Do not propose pagination, "load more", FlashList or other list-windowing work. `ContentRow`'s FlatList is a placeholder.

## State rules

- **Server data** (home, title details, providers, archive metadata) lives in **TanStack Query**. Query keys are in
  `src/lib/queryKeys.ts` and always include `mediaType` with the id (movie 1399 and tv 1399 are different titles).
- **User data** lives in **Zustand** with `persist` on MMKV: `stores/watchlist.ts` (My List), `stores/progress.ts` (playback position). Settings: not built yet. `lib/storage.ts` is the only file that touches MMKV (falls back to memory if the native module is missing); `types/mmkv.d.ts` declares its few calls because the package ships no types. Decision logic is pure in `stores/rules.ts` (tested in `test/rules.spec.ts`): ignore under 30 s, finished at 95% or last 90 s, resume 5 s early, keep the 20 most recent. Select stored data directly and build derived arrays in `useMemo` (a selector that returns a new array re-renders forever).
- **Focus state and the player stay local** to components. Never put focus in Zustand or Query.
- The Worker is the only thing that holds the TMDB token. **Never put an API key in the app bundle**, in a
  committed file, or in a chat message.

## Focus rules (Vega)

- `TVFocusGuideView autoFocus` per row remembers position only when focus *enters* it by D-pad.
- `hasTVPreferredFocus` works **only on first mount**. To restore focus after Back, Browse keeps the last-focused card's
  ref and calls `.focus()` in `useFocusEffect` (one `requestAnimationFrame` later).
- Details traps focus on all four sides because Browse stays mounted under it.
- Cards always have a 4 px (design) border, transparent when unfocused, so focus never shifts layout.

## Commands

App (run in `vega/`):

| Task | Command |
|---|---|
| Type check | `npx tsc --noEmit` |
| Lint | `npm run lint` (covers `src` and `test` only, not `scripts/*.mjs`) |
| Tests | `npm test` (jest; see the test gotcha below) |
| One test file / one test by name | `npx jest test/Bootstrap.spec.tsx` / `npx jest -t "<name>"` |
| Update snapshots | `npm run test:snapshot` |
| Lint + test + release build | `npm run release` |
| Metro | `npm start` |
| Build | Vega Studio "Debug build and run", or `npm run build:debug` |
| Regenerate fallback home | `node --env-file=.env scripts/build-fallback.mjs` (needs `.env` with `TMDB_TOKEN=`). `--only <lane-id>[,id]` rebuilds just those lanes; `--fresh` ignores the 24 h response cache in `.tmp/cache` |

Worker (run in `worker/`):

| Task | Command |
|---|---|
| Dev server (port 8787) | `npm run dev` |
| Tests (vitest, watch mode) | `npm test` |
| One test file, run once | `npx vitest run test/reshape.spec.ts` |
| Types after changing `.dev.vars` or bindings | `npx wrangler types` |
| Production secret | `npx wrangler secret put TMDB_TOKEN` |
| Deploy | `npx wrangler deploy` |

Local Worker secrets go in `worker/.dev.vars` (gitignored). The `.env` for the fallback script goes in `vega/.env` (gitignored).

## Map of the app (`vega/src`)

- `App.tsx`: QueryClientProvider > NavigationContainer > RootNavigator. `enableScreens()` and `enableFreeze(true)` at module level.
- `navigation/`: `types.ts` (RootStackParamList: Browse, Details) and `RootNavigator.tsx` (JS stack, headers hidden).
- `components/`: `FocusableButton`, `BrandHeader` (top-left logo with the Worker-supplied one-line tagline to its right; Browse hides the whole header only once the list has scrolled past `HEADER_HIDE_OFFSET` with focus below lane 0, and shows it when focus enters lane 0 (which also scrolls the list to offset 0) or the list is back near the top (neither signal alone works: see `BrowseScreen`); the first lane's top margin is `HEADER_BOTTOM`). The tagline comes from `TAGLINES` in `worker/src/screens.ts` via the screen response; the bundled fallback has none, so offline shows the logo alone. Fonts by name live in `theme/fonts.ts`.
- `features/browse/`: `BrowseScreen`, `ContentRow`, `PosterCard`, `homeQuery.ts` (the one home query definition and `HOME_OPTIONS`, shared by `hooks/useHome.ts` and `prepareApp`).
- `features/details/`: `DetailsScreen` (Starz-style: full-bleed backdrop + `assets/image/scrim.png` (one baked gradient, drawn with `cover`; Vega ignores `stretch`), logo-or-text title, certification chip, "Starring", buttons; tab row peeks at the bottom and focus drives `scrollTo`), `DetailsTab`, `CastCrewPanel` (Directed/Created By, Written By, 15 cast), `AlsoWatchedPanel` + `LandscapeCard` (4x2 grid, pushes another Details), `hooks/useTitleDetails.ts` (retry rules: no retry on 4xx, one retry otherwise). New `TitleDetailsSchema` fields (incl. `providers`) use `.default()` so an older Worker still parses. Shared colors live in `src/theme/colors.ts`.
- `features/player/`: `PlayerScreen` (Details > Play > `Player` route with `{title, archiveId}`), `hooks/useArchiveStream.ts`. Saves position (on pause, every 30 s, on exit; forgets it at the end) and starts at `startAt` (Resume) once `loadedmetadata` fires. Details shows Resume + Start over when a position is saved, and Add to My List / In My List. When you return to Browse, focus goes back to the card you left; if that card is gone (removed from My List, finished in Continue Watching) it goes to the nearest remaining card in the same lane, then to the lane now sitting there, then to the first card (`browse/focusRestore.ts`, tested in `test/focusRestore.spec.ts`; cards register themselves with the screen as they mount). Home gets device-local lanes from `features/browse/hooks/useLocalLanes.ts` (Continue Watching, My List; shown only when non-empty, ahead of the server lanes). Uses `@amazon-devices/react-native-w3cmedia` in URL mode: `new VideoPlayer()` -> `initialize()` -> `src` -> `play()`, rendered by `KeplerVideoView` with `showControls={false}`: the built-in controls trapped focus on their speed menu, so `PlayerControls` draws our own bottom bar (elapsed, progress, total; no buttons; hides after 4 s, never while paused). Controls: center button / remote Play-Pause toggles at once (a big play/pause icon shows centered with the bar, `PlayerIcons.tsx`); Left/Right and the remote's rewind/fast-forward skip 10 s and flash a back/forward 10 icon; Back with the bar hidden only brings the bar up, Back with it showing leaves the player. A full-screen `Pressable` (`player-surface`) holds focus so the keys reach the player. The progress bar (`player-progress`) is focusable too: Down from the video focuses it, Up returns; the bar also hides focus back to the video when it fades. Holding Left/Right on the bar (or the remote's rewind/fast-forward anywhere) past 500 ms scrubs: playback pauses, a target time (with a time bubble on the thumb) steps x10, x30, x60 every 2.5 s of holding, shown as three arrows lit to the speed (`scrub.ts`, tested), and key-up (or 450 ms of silence) jumps there and resumes. After any skip the bar shows and chains from the pending target (`pendingSeek`), not the player's old clock, so the time does not jump back and forth while it seeks. The remote's own Play/Pause, Rewind and Fast-forward keys come through `useTVEventHandler` (`playpause`, `rewind`/`skip_backward`, `forward`/`skip_forward`, key-down only) and act at once. **No on-screen Back buttons anywhere: TV users use the remote's Back key.** Non-free Details titles have no play button: they open on the WHERE TO WATCH tab (`WhereToWatchPanel`: Stream / Free / Rent / Buy logos, US only, credit line "Streaming availability by JustWatch" required by TMDB's terms) plus a one-line summary in the hero (`availability.ts`). The tiles are not focusable and don't launch other apps: Vega can't open them for us yet. The player is native: always `pause()` + `deinitialize()` on unmount. First `error` retries once with the Worker's `fallbackUrl` (direct server). `manifest.toml` `wants.service` entries are required for media. Follow Amazon's guide: https://developer.amazon.com/docs/vega/2.0/media-player
- `api/`: `http.ts` (`getJson`, `ApiError` with kinds network/timeout/http/parse), `tmdb.ts` (`getTitleDetails`, calls the Worker),
  `curation.ts` (`parseHome`; `getScreen(name, {lanes, items})` calls the Worker with a 5 s timeout and, for `home` only, falls back to the bundled `homeFallback.json` on ANY failure).
- `types/`: `curation.ts` (Zod: Playback, LaneItem, Lane, HomeResponse) and `tmdb.ts` (Zod: TitleDetails). Both mirror the Worker.
- `data/homeFallback.json`: generated, do not hand-edit. `scripts/` generates it.
- `bootstrap/`: `Bootstrap.tsx` (splash manager) and `prepareApp.ts` (prefetches the home query, capped at 6 s). `App.tsx` nests `QueryClientProvider > Bootstrap > NavigationContainer`, so nothing navigable mounts until startup finishes. Add future startup work (restore Zustand/MMKV state) to `prepareApp`.
- `theme/layout.ts`: `px()`, `SAFE_X`, `SAFE_Y`. `utils/imageUrl.ts`: `posterUrl`, `backdropUrl`.

Worker (`worker/src`): `index.ts` (router: `GET /v1/title/(movie|tv)/<id>`, `GET /v1/screens/<home|movies|series>?lanes=N&items=M`, `GET /v1/archive/<id>/stream` (best MP4 for an Internet Archive item), alias
`GET /v1/home`), `reshape.ts` (pure TMDB-to-contract mapping), `archive.ts` (`pickStream`: prefers Archive's H.264 derivative, then the 512Kb MP4, then a sane-sized original MP4; never OGV/MKV/MPEG-2), `types.ts` (response contract, mirrors the app's `curation.ts`),
`lanes.ts` (lane registry: WHAT a lane is: `id`, `type`, `limit`, `source`), `screens.ts` (placements: WHICH lanes a screen shows and
their explicit `order`), `build.ts` (fetches live TMDB lanes, takes curated lanes from `data/curated.json`, drops a failed lane instead
of failing the screen). Lane `type` (manual|rule|free, add more in `LaneType`) is separate from `source.kind` (`tmdb` live, `curated`
bundled). Live lanes cost one TMDB request each (Workers allow ~50 subrequests per call), which is why Archive-matched lanes are built
offline by `scripts/build-fallback.mjs` and copied into the Worker with `scripts/sync-curated.mjs`. Reorder lanes by editing `order`
in `screens.ts` (gaps of 10; lowest first; `enabled: false` hides one).
The response contract is `TitleDetails` in `reshape.ts`. **Change it together with `vega/src/types/tmdb.ts`.**

## Data contracts

- Home: `HomeResponse { schemaVersion: 1, version, publishedAt, lanes[] }`. `parseHome` is tolerant: it drops bad lanes
  and items (and unknown lane types) with `onDrop`, and throws `HomeParseError` only for a bad envelope or schema version.
- Lane types known to the app: `manual`, `rule`, `free`. Items carry `playback: { type: 'archive', id } | { type: 'providers' }`.
- Image paths are TMDB paths starting with `/`. URLs are built only in `utils/imageUrl.ts`.

## Gotchas that already cost time

1. **Zod 4 and Metro:** needs `@babel/plugin-transform-export-namespace-from` pinned to **`^7`** (Babel 8 is npm's default
   now and conflicts with `@babel/core` 7). It's in `babel.config.js`. Clear caches with `rm -rf build` if the old error returns.
2. `index.js` must use the **named** import `import { App } from './src/App'`. A wrong import leaves the splash up, then an
   ANR ("AppNotResponding" in the `.acr`) because the root never renders. The `.acr` will not contain the JS error.
3. **Jest only runs files under a `/test/` directory** (`testRegex` in `jest.config.json`), so `src/api/curation.test.ts`
   is not picked up. Move it to `test/` or change the regex before relying on it. Jest maps
   `@amazon-devices/react-native-kepler` to `test/__mocks__/react-native-kepler.js` and `~/…` to `src/…`; extend that mock
   when a test touches new Kepler APIs.
4. `worker/test/index.spec.ts` is the wizard's Hello World test and fails against the real router. Rewrite it when tests resume.
5. The fallback script's auto-picked Archive ids ("archive AUTO (check it)") can be wrong: open `https://archive.org/details/<id>`.
6. `amazon-devices/keplerscript-commonmodules` drags in an old `metro-react-native-babel-preset@0.76.9`. Keep
   `@react-native/babel-preset` in `babel.config.js`.
7. Harmless log noise: `NativeEventEmitter ... addListener`, `InteractionManager deprecated`, `topPress`, `RCTSafeAreaView`,
   Watchman recrawl warnings, `cp: ... assets/*` while there are no bundled assets.
8. Add `*.acr` (Vega crash reports) to `.gitignore` if you copy one into the repo.
9. `postinstall` symlinks `node_modules/@amzn/react-native-kepler` to the `@amazon-devices` package. On a "cannot find
   `@amzn/...`" error, rerun `npm install` first.

## Conventions

- TypeScript strict. Prettier: single quotes, semicolons, trailing commas, width 100. ESLint extends `@react-native` + Kepler plugin.
- `testID`s follow the test plan: `browse-screen`, `browse-loading`, `browse-error`, `browse-retry`, `lane-<slug>`,
  `poster-<mediaType>-<tmdbId>`, `details-screen`, `details-play`, `details-back`, `details-meta`, `details-overview`.
- Memoize rows and cards and pass stable callbacks (`useCallback`) so moving focus re-renders only two cards.
- Prefer one small, typed function per concern; parse external data with Zod at the boundary and trust the types after that.

## Status and roadmap

Done: navigation (Browse > Details), fallback home, Zod contracts, `px()` scaling, Worker title route (deployed), title details on screen,
Details cast & crew and similar-titles panels. Tests so far: app `test/App.spec.tsx`, `test/Bootstrap.spec.tsx` (with snapshots);
Worker `reshape`, `routes`, `screens` specs.

Next, in order: regenerate the 15-lane fallback home and review the report, provider
buttons (Watchmode), the player for Internet Archive titles, Zustand stores on MMKV, then the rest of the tests (U-/C-/E2E- plan in the "VegaTV App Test Plan" doc).

Fallback home: `scripts/fallback-input.json` defines 15 lanes as **sources** (`manual`, `tmdb` = one list or discover request,
`archive` = one collection search) with a `limit` (20 per TMDB lane, which is one request, so no paging; up to 40 for Archive lanes).
`build-fallback.mjs` builds `src/data/homeFallback.json` from it. Titles must agree between TMDB and the Archive (see `isSameTitle`),
and free lanes need an Archive `.mp4`. Review the report for "archive AUTO (check it)" rows.
Any lane can set `"exclude": [tmdbId, ...]`. Archive lanes skip titles already in an earlier free lane, so lane order matters.
Only ship Archive titles you are confident are public domain or openly licensed: popularity-sorted collections include
copyrighted uploads and adult exploitation films, which is what `exclude` is for.

## Design docs (Claude Docs)

- VegaTV App Architecture: https://claude.ai/artifact/WF9cVuwYPuz4HudRUdHh8F
- VegaTV App Test Plan: https://claude.ai/artifact/YCprhBEdcRiaNCW92a7uSf
- Swimlane Curation Service Plan: https://claude.ai/artifact/RCmJC32sxZUxw1f65wBsPd

## Side menu and sections
- `Browse` route is `features/shell/MainScreen.tsx`: a left `SideMenu` (slim icon rail; opens over the content to show labels while any item has focus) plus one section: `home` (BrowseScreen), `mylist` (poster grid), `search` (placeholder), `settings`, `profile`. Switching sections remounts the content (keyed), so its first item takes focus. Back from any section returns to Home (`BackHandler`); Back on Home exits. Details/Player open on top, so the section is preserved.
- Content sits right of `RAIL_WIDTH`. Lanes must NOT trap focus on the left (`ContentRow` only traps right), or you could not reach the menu.
- Menu icons are white PNGs in `assets/image/menu/` recolored with `tintColor`.
- Profile (`stores/profile.ts`): name + avatar color, per device. Settings (`stores/settings.ts`): `showNonFree` (default on). `lib/freeOnly.ts` (`applyFreeFilter`) hides non-free titles (anything whose playback is not `archive`) and empty lanes on Home and My List; tested in `test/freeOnly.spec.ts`.
- Focus rules for the menu: Left is the only way into it (`MainScreen` wraps the content in `TVFocusGuideView trapFocusUp trapFocusDown`); the menu is an `autoFocus` guide, so entering it lands on the item you last used. Back: content -> focus the menu; menu -> `ExitDialog` ("Stay" is preferred) -> Exit calls `BackHandler.exitApp()`; Back on the dialog dismisses it.

## Search and text entry
- Vega's own text field is not reliable, so all text entry uses `components/OnScreenKeyboard.tsx` (A-Z, 0-9, SPACE/DELETE/CLEAR; D-pad). Used by Search and by the Profile name (saved 500 ms after you stop typing).
- `features/search/SearchScreen.tsx`: keyboard on the left, a grid of `PosterCard`s on the right (opens Details). Typing runs plain search (`GET /v1/search?q=`, debounced 400 ms, 2+ chars); the "ASK FLICK DUDE" key (3+ chars) sends the text to the agent (`GET /v1/ask?q=`) and shows its short answer above the cards. Typing again returns to plain search. The "show non-free" setting filters both.
- Worker: `src/search.ts` (TMDB search/multi -> cards; a person's `known_for` titles are added; `playbackFor` marks curated free titles playable), `src/ask.ts` (Claude tool-use agent: search_titles, search_people, get_person_credits, free_catalog, show_results; it can only return titles its tools showed it, and "free" is always re-derived from our catalog). Needs `npx wrangler secret put ANTHROPIC_API_KEY`; optional `ASK_MODEL` var (default `claude-haiku-5-5`); `ASK_LIMITER` rate limit is in `wrangler.jsonc`. Without the key /v1/ask returns 503 and plain search still works.
- Typecheck the app straight from `vega/`: `node node_modules/typescript/bin/tsc --noEmit --skipLibCheck` (only the two known test files fail).

## Browse lanes (Vega Carousel)

Browse is a vertical `Carousel` of lanes (`BrowseScreen.tsx`); each lane is a `ContentRow` holding a horizontal `Carousel` (own `uniqueId`). A Carousel is told sizes, not measured, so every lane has an explicit layout in `src/features/browse/laneLayouts.ts` (`poster`, `landscape`, `hero`; hero size is a placeholder). A lane picks one with the optional `layout` field (default `poster`); to add one, extend `LANE_LAYOUT_IDS` in `types/curation.ts` and `LANE_LAYOUTS`. When the device-local lanes (Continue Watching, My List) or their cards change, Browse rebuilds the whole vertical Carousel (key in `BrowseScreen.tsx`) and returns to the top lane and first card, instead of patching the Carousel (animated patching left lanes duplicated). Not yet verified on a device: focus restore after returning from Details relies on the native Carousel retaining its last-focused item (the old FlatList restore logic was removed).
