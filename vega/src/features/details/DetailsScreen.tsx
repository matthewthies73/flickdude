// src/features/details/DetailsScreen.tsx
// Starz-style layout: a full-bleed backdrop with the title, facts and buttons
// at the bottom-left, and a tab row peeking in at the bottom. Focusing a tab
// (or anything below it) scrolls the page up to show "Cast & Crew" or
// "Others also watched".
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  BackHandler,
  Text,
  View,
} from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import { useFocusEffect } from '@amazon-devices/react-navigation__native';
import type { DetailsScreenProps } from '../../navigation/types';
import { backdropUrl, logoUrl } from '../../utils/imageUrl';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import { colors } from '../../theme/colors';
import type { LaneItem } from '../../types/curation';
import type { Recommendation, TitleDetails } from '../../types/tmdb';
import { useProgress } from '../../stores/progress';
import { useWatchlist } from '../../stores/watchlist';
import { episodeKey, resumeAt, titleKey, type ProgressEntry } from '../../stores/rules';
import { formatTime } from '../../utils/formatTime';
import { useTitleDetails } from './hooks/useTitleDetails';
import { FocusableButton } from '../../components/FocusableButton';
import { DetailsTab, TAB_HEIGHT } from './DetailsTab';
import { CastCrewPanel } from './CastCrewPanel';
import { AlsoWatchedPanel, cardId } from './AlsoWatchedPanel';
import { WhereToWatchPanel } from './WhereToWatchPanel';
import { availabilityLine } from './availability';
import { PanelFocusContext } from './panelFocus';
import { EpisodesPanel } from './EpisodesPanel';
import type { Episode } from '../../types/season';

type TabId = 'where' | 'episodes' | 'cast' | 'also';

// What the page looked like when you left it (by route), so coming Back from another Details
// page (via "Others also watched") finds the tabs open and the same card focused, not the
// initial state. Dropped when the route is popped.
type ViewState = { tab: TabId; scrolled: boolean; lastCard: string | null };
const savedViews = new Map<string, ViewState>();

// The scrim image is local, so it is nearly instant; don't hold the page for it longer than this.
const SCRIM_WAIT_MS = 400;

const SCREEN_HEIGHT = Dimensions.get('window').height;
// How much of the tab row shows before the user scrolls.
const TAB_PEEK = px(130);
const HERO_HEIGHT = SCREEN_HEIGHT - TAB_PEEK;
// Where the tab row sits (from the top of the screen) once scrolled.
const TABS_TOP_WHEN_SCROLLED = px(150);
const SCROLL_Y = HERO_HEIGHT - TABS_TOP_WHEN_SCROLLED;

// The page stays hidden until everything it shows is ready (details, backdrop, logo), then
// fades in all at once, so nothing pops in or shifts while it loads. Browse warms up the
// title while you rest on its poster (prefetch.ts), so most opens are ready immediately and
// the fade starts with the screen change. MAX is the give-up point (a slow image must not
// hold the page back forever).
const REVEAL_MAX_MS = 3000;
const REVEAL_FADE_MS = 150;

const LOGO_MAX_WIDTH = px(560);
const LOGO_MAX_HEIGHT = px(170);
// Top of the logo slot, as a fraction of screen height (0.2 puts the logo in the upper third; raise it to move the block down).
// Widest the logo / facts / logline column gets.
const INFO_MAX_WIDTH = px(780);
const LOGO_TOP = 0.2;

// 148 -> "2h 28m", 45 -> "45m"
function formatRuntime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// The facts after the certification chip: runtime or seasons, genres, year.
function buildMeta(d: TitleDetails): string {
  const parts: string[] = [];
  if (d.mediaType === 'tv' && d.seasons) {
    parts.push(`${d.seasons} season${d.seasons > 1 ? 's' : ''}`);
  } else if (d.runtimeMinutes) {
    parts.push(formatRuntime(d.runtimeMinutes));
  }
  if (d.genres.length > 0) parts.push(d.genres.slice(0, 3).join(', '));
  if (d.year) parts.push(String(d.year));
  return parts.join('  |  ');
}

// Which button takes focus when the page is in its initial state.
function initialButtonKey(isFree: boolean, mediaType: string, saved: ProgressEntry | undefined): string {
  if (saved && (isFree || saved.episode)) return 'resume';
  if (isFree && mediaType === 'movie') return 'play';
  return 'list';
}

export function DetailsScreen({ route, navigation }: DetailsScreenProps) {
  const { tmdbId, mediaType, title, playback } = route.params;
  const isFree = playback.type === 'archive';

  const { data, isPending, isError, error } = useTitleDetails(mediaType, tmdbId);

  const scrollRef = useRef<ScrollView>(null);
  // Free titles open on Cast & Crew (TV: Episodes); others start on Where to watch.
  // TV opens on Episodes (its first tab); movies keep Cast & Crew (free) or Where to watch.
  const initialTab: TabId = mediaType === 'tv' ? 'episodes' : isFree ? 'cast' : 'where';
  // The season shown in the Episodes tab. Starts on the season you were last watching.
  const lastSeason = useProgress.getState().entries[titleKey(mediaType, tmdbId)]?.episode?.season;
  const [season, setSeason] = useState(lastSeason ?? 1);
  const restored = savedViews.get(route.key);
  const [tab, setTab] = useState<TabId>(restored?.tab ?? initialTab);
  const [scrolled, setScrolled] = useState(restored?.scrolled ?? false);
  // True once focus is inside the open panel (a season, an episode, a card). While a TAB has focus it is
  // false, and the episode cards cannot take focus: Down from the tabs then reaches the seasons, never
  // skips over them to an episode.
  const [inPanel, setInPanel] = useState(false);
  const scrolledRef = useRef(scrolled);
  scrolledRef.current = scrolled;
  // The button that takes focus when the page is in its initial state.
  const initialButtonRef = useRef<View | null>(null);
  // Up/Down between the buttons and the tab row go to the one you were last on (the focus
  // engine would otherwise pick whatever is nearest in a straight line).
  const buttonNodes = useRef(new Map<string, View>()).current;
  const tabNodes = useRef(new Map<TabId, View>()).current;
  const [lastButton, setLastButton] = useState<string | null>(null);
  const buttonRef = (key: string) => (node: View | null) => {
    const initialKey = initialButtonKey(isFree, mediaType, useProgress.getState().entries[titleKey(mediaType, tmdbId)]);
    if (node) buttonNodes.set(key, node);
    else buttonNodes.delete(key);
    if (key === initialKey) initialButtonRef.current = node;
  };
  const tabRef = (id: TabId) => (node: View | null) => {
    if (node) tabNodes.set(id, node);
    else tabNodes.delete(id);
  };
  // "Others also watched" cards, and the one that opened another page (to return to).
  const cardNodes = useRef(new Map<string, View>()).current;
  const lastCardRef = useRef<string | null>(restored?.lastCard ?? null);
  // True while focus is being put back on that card; stray focus meanwhile must not move the page.
  const restoringRef = useRef(false);
  const cardLandedRef = useRef(false);

  useEffect(() => {
    savedViews.set(route.key, { tab, scrolled, lastCard: lastCardRef.current });
  }, [route.key, tab, scrolled]);
  useEffect(() => navigation.addListener('beforeRemove', () => void savedViews.delete(route.key)), [navigation, route.key]);

  // Dim the backdrop and show the small pinned title while scrolled.
  const dim = useRef(new Animated.Value(restored?.scrolled ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(dim, {
      toValue: scrolled ? 1 : 0,
      duration: 250,
      useNativeDriver: true,
    }).start();
  }, [scrolled, dim]);

  const reveal = useRef(new Animated.Value(0)).current;
  const [gaveUp, setGaveUp] = useState(false);
  const [backdropLoaded, setBackdropLoaded] = useState(false);
  const [logoLoaded, setLogoLoaded] = useState(false);
  // The scrim (gradient) must be painted with the backdrop, or the bare photo flashes first.
  const [scrimLoaded, setScrimLoaded] = useState(false);
  const [scrimWaited, setScrimWaited] = useState(false);
  useEffect(() => {
    const max = setTimeout(() => setGaveUp(true), REVEAL_MAX_MS);
    const scrim = setTimeout(() => setScrimWaited(true), SCRIM_WAIT_MS);
    return () => {
      clearTimeout(max);
      clearTimeout(scrim);
    };
  }, []);
  // Reopened on a scrolled page: put the scroll position back (no animation).
  useEffect(() => {
    if (restored?.scrolled) requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: SCROLL_Y, animated: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const buttonsOpacity = dim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const scrollTo = useCallback((y: number) => {
    scrollRef.current?.scrollTo({ y, animated: true });
    setScrolled(y > 0);
  }, []);

  const showTab = useCallback(
    (id: TabId) => {
      if (restoringRef.current) return; // focus is on its way back to a card
      setInPanel(false);
      setTab(id);
      scrollTo(SCROLL_Y);
    },
    [scrollTo],
  );

  // Back from the open tabs: back to the initial state (tabs closed, a button focused).
  // Back from the initial state is left to the navigator.
  const resetToInitial = useCallback(() => {
    lastCardRef.current = null;
    scrollTo(0);
    setTimeout(() => initialButtonRef.current?.focus(), 30);
    setTimeout(() => {
      if (!scrolledRef.current) initialButtonRef.current?.focus();
    }, 250);
  }, [scrollTo]);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!scrolledRef.current) return false;
        resetToInitial();
        return true;
      });
      return () => sub.remove();
    }, [resetToInitial]),
  );

  // Coming back from a page opened through "Others also watched": focus the card you left
  // (retrying while the screen transition settles, like Browse does).
  useFocusEffect(
    useCallback(() => {
      const id = lastCardRef.current;
      if (!id) return undefined;
      restoringRef.current = true;
      cardLandedRef.current = false;
      const timers = [0, 150, 400, 800, 1400].map(delay =>
        setTimeout(() => {
          if (!cardLandedRef.current) cardNodes.get(id)?.focus();
        }, delay),
      );
      const done = setTimeout(() => {
        restoringRef.current = false;
      }, 2000);
      return () => {
        timers.forEach(clearTimeout);
        clearTimeout(done);
        restoringRef.current = false;
      };
    }, [cardNodes]),
  );
  const registerCard = useCallback(
    (id: string, node: View | null) => {
      if (node) cardNodes.set(id, node);
      else cardNodes.delete(id);
    },
    [cardNodes],
  );
  const handleFocusCard = useCallback(() => {
    cardLandedRef.current = true;
    restoringRef.current = false;
    setInPanel(true);
    scrollTo(SCROLL_Y); // a card is only reachable with the tabs open
  }, [scrollTo]);

  // This title as a poster card: what Continue Watching and My List save.
  const savedItem = useMemo<LaneItem>(
    () => ({
      tmdbId,
      mediaType,
      title,
      year: data?.year ?? null,
      posterPath: data?.posterPath ?? null,
      playback,
    }),
    [tmdbId, mediaType, title, playback, data?.year, data?.posterPath],
  );

  const key = titleKey(mediaType, tmdbId);
  const saved = useProgress(s => s.entries[key]);
  // Resume shows for free movies and for TV with a saved episode. (TV starts from the Episodes tab.)
  const showResume = !!saved && (isFree || !!saved.episode);
  const initialKey = initialButtonKey(isFree, mediaType, saved);
  const inList = useWatchlist(s => s.items.some(i => titleKey(i.mediaType, i.tmdbId) === key));

  const startPlayback = useCallback(
    (startAt: number) => {
      if (saved?.episode) {
        // TV: the episode you were watching.
        navigation.navigate('Player', { title, archiveId: saved.episode.archiveId, item: savedItem, startAt, episode: saved.episode });
      } else if (playback.type === 'archive') {
        navigation.navigate('Player', { title, archiveId: playback.id, item: savedItem, startAt });
      }
    },
    [playback, navigation, title, savedItem, saved],
  );
  // An episode from the Episodes tab: resumes where you stopped in it.
  const playEpisode = useCallback(
    (s: number, e: Episode) => {
      if (!e.archiveId) return;
      const p = useProgress.getState().episodes[episodeKey(tmdbId, s, e.number)];
      const ref = { season: s, number: e.number, name: e.name, archiveId: e.archiveId };
      navigation.navigate('Player', {
        title,
        archiveId: e.archiveId,
        item: savedItem,
        startAt: p && !p.watched ? resumeAt(p.positionSec) : 0,
        episode: ref,
      });
    },
    [navigation, title, savedItem, tmdbId],
  );
  const handlePlay = useCallback(() => startPlayback(0), [startPlayback]);
  const handleResume = useCallback(() => {
    if (saved) startPlayback(resumeAt(saved.positionSec));
  }, [saved, startPlayback]);
  const handleStartOver = useCallback(() => {
    useProgress.getState().clear(mediaType, tmdbId); // so "Resume" doesn't linger
    startPlayback(0);
  }, [mediaType, tmdbId, startPlayback]);
  // Reset progress without playing: the title leaves Continue Watching, and focus falls to "Play".
  const handleResetProgress = useCallback(() => {
    useProgress.getState().clear(mediaType, tmdbId);
  }, [mediaType, tmdbId]);
  const handleToggleList = useCallback(() => useWatchlist.getState().toggle(savedItem), [savedItem]);

  const toTop = useCallback(() => {
    if (restoringRef.current) return;
    scrollTo(0);
  }, [scrollTo]);
  const onButtonFocus = (key: string) => () => {
    setLastButton(key);
    toTop();
  };
  const buttonDestination = lastButton ? buttonNodes.get(lastButton) : undefined;
  const tabDestination = tabNodes.get(tab);

  const openRecommendation = useCallback(
    (r: Recommendation) => {
      lastCardRef.current = cardId(r);
      savedViews.set(route.key, { tab, scrolled: scrolledRef.current, lastCard: cardId(r) });
      navigation.push('Details', {
        tmdbId: r.tmdbId,
        mediaType: r.mediaType,
        title: r.title,
        playback: { type: 'providers' },
      });
    },
    [navigation, route.key, tab],
  );

  const backdrop = data ? backdropUrl(data.backdropPath) : null;

  // Title as artwork when TMDB has a logo, otherwise plain text.
  let logo: { uri: string; width: number; height: number } | null = null;
  if (data?.logo) {
    const uri = logoUrl(data.logo.path);
    if (uri) {
      const ar = data.logo.aspectRatio;
      const width = Math.min(LOGO_MAX_WIDTH, LOGO_MAX_HEIGHT * ar);
      logo = { uri, width, height: width / ar };
    }
  }

  // Ready = details are in (or failed) and the images they point to have loaded (or failed).
  const ready = (gaveUp || (!isPending && (!backdrop || backdropLoaded) && (!logo || logoLoaded) && (scrimLoaded || scrimWaited)));
  useEffect(() => {
    if (ready) Animated.timing(reveal, { toValue: 1, duration: REVEAL_FADE_MS, useNativeDriver: true }).start();
  }, [ready, reveal]);

  // TV with real seasons gets an Episodes tab.
  const hasEpisodes = mediaType === 'tv' && (data?.seasonList.length ?? 0) > 0;
  // A show with no season list: Episodes has nothing to show, so fall back to the usual first tab.
  useEffect(() => {
    if (data && tab === 'episodes' && !hasEpisodes) setTab(isFree ? 'cast' : 'where');
  }, [data, tab, hasEpisodes, isFree]);

  const starring = data ? data.cast.slice(0, 3).map(c => c.name).join(', ') : '';
  const meta = data ? buildMeta(data) : mediaType === 'movie' ? 'Movie' : 'TV series';

  return (
    <TVFocusGuideView
      style={styles.screen}
      testID="details-screen"
      trapFocusUp
      trapFocusDown
      trapFocusLeft
      trapFocusRight
    >
      <Animated.View style={[styles.fill, { opacity: reveal }]}>
        {/* Fixed layers behind the page: backdrop, scrims, and the scrolled-state dimmer. */}
        {backdrop && (
          <Image
            aria-label={`${title} backdrop`}
            source={{ uri: backdrop }}
            style={styles.fill}
            resizeMode="cover"
            onLoad={() => setBackdropLoaded(true)}
            onError={() => setBackdropLoaded(true)}
            testID="details-backdrop"
          />
        )}
        {/* One baked scrim (left + bottom + radial), screen-proportioned and drawn with
          cover: Vega ignores resizeMode="stretch", so tiny stretched gradients don't work. */}
        <Image
          aria-label="TODO"
          source={require('../../../assets/image/scrim.png')}
          style={styles.fill}
          resizeMode="cover"
          onLoad={() => setScrimLoaded(true)}
          onError={() => setScrimLoaded(true)}
        />
        <Animated.View pointerEvents="none" style={[styles.fill, styles.dimmer, { opacity: dim }]} />

        <ScrollView
          ref={scrollRef}
          style={styles.fill}
          scrollEnabled={false} // focus moves the page; the remote never drags it
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero} testID="details-hero">
            <View style={styles.info}>
              <View style={styles.logoSlot}>
                {logo ? (
                  <Image
                    aria-label={title}
                    source={{ uri: logo.uri }}
                    style={{ width: logo.width, height: logo.height }}
                    resizeMode="contain"
                    onLoad={() => setLogoLoaded(true)}
                    onError={() => setLogoLoaded(true)}
                    testID="details-logo"
                  />
                ) : (
                  // Title comes from the route params, so it's on screen instantly.
                  <Text style={styles.title} numberOfLines={2} testID="details-title">
                    {title}
                  </Text>
                )}
              </View>

              {isFree && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>FREE TO WATCH</Text>
                </View>
              )}

              <View style={styles.metaRow}>
                {data?.certification ? (
                  <View style={styles.chip} testID="details-certification">
                    <Text style={styles.chipText}>{data.certification}</Text>
                  </View>
                ) : null}
                <Text style={styles.meta} testID="details-meta">
                  {meta}
                </Text>
              </View>

              {!isFree && data && (
                <Text style={styles.availability} numberOfLines={1} testID="details-availability">
                  {availabilityLine(data.providers)}
                </Text>
              )}

              {data && data.overview !== '' && (
                <Text style={styles.overview} numberOfLines={4} testID="details-overview">
                  {data.overview}
                </Text>
              )}

              {starring !== '' && (
                // Sibling Texts, not nested: nested <Text> is unreliable on Vega.
                <View style={styles.starringRow} testID="details-starring">
                  <Text style={styles.starringLabel}>Starring:</Text>
                  <Text style={styles.starring} numberOfLines={1}>
                    {starring}
                  </Text>
                </View>
              )}

              {isError && (
                <Text style={styles.errorNote} testID="details-error">
                  Couldn't load details.
                  {__DEV__ ? `  (${error.message})` : ''}
                </Text>
              )}

            </View>

            {/* Fades out while the tabs are scrolled up (focus on a button scrolls back down and
              brings it back, so they stay reachable with Up). */}
            <Animated.View style={[styles.buttons, { opacity: buttonsOpacity }]}>
              <TVFocusGuideView destinations={buttonDestination ? [buttonDestination] : []}>
              <View style={styles.buttonRow}>
              {showResume && saved && (
                <>
                  <FocusableButton
                    label={`Resume ${saved.episode ? `S${saved.episode.season} E${saved.episode.number}  ` : ''}${formatTime(resumeAt(saved.positionSec))}`}
                    variant="primary"
                    testID="details-resume"
                    buttonRef={buttonRef('resume')}
                    hasTVPreferredFocus
                    onFocus={onButtonFocus('resume')}
                    onPress={handleResume}
                  />
                  <FocusableButton label="Start over" buttonRef={buttonRef('startOver')} testID="details-start-over" onFocus={onButtonFocus('startOver')} onPress={handleStartOver} />
                  <FocusableButton
                    label="Remove from Continue Watching"
                    buttonRef={buttonRef('reset')}
                    testID="details-reset-progress"
                    onFocus={onButtonFocus('reset')}
                    onPress={handleResetProgress}
                  />
                </>
              )}
              {isFree && mediaType === 'movie' && !saved && (
                <FocusableButton
                  label="Play"
                  variant="primary"
                  testID="details-play"
                  buttonRef={buttonRef('play')}
                    hasTVPreferredFocus
                  onFocus={onButtonFocus('play')}
                  onPress={handlePlay}
                />
              )}
              <FocusableButton
                label={inList ? 'In My List' : 'Add to My List'}
                // Non-free titles have nothing else to press here, so this takes focus first.
                {...(initialKey === 'list' ? { variant: 'primary' as const, hasTVPreferredFocus: true } : {})}
                buttonRef={buttonRef('list')}
                testID="details-my-list"
                onFocus={onButtonFocus('list')}
                onPress={handleToggleList}
              />
            </View>
              </TVFocusGuideView>
            </Animated.View>
          </View>

          <View style={styles.tabRow}>
            <TVFocusGuideView style={styles.tabGuide} destinations={tabDestination ? [tabDestination] : []}>
            <View style={styles.tabRowInner}>
            {hasEpisodes && (
              <DetailsTab
                label="EPISODES"
                active={tab === 'episodes'}
                onFocus={() => showTab('episodes')}
                testID="details-tab-episodes"
                tabRef={tabRef('episodes')}
              />
            )}
            {!isFree && (
              <DetailsTab
                label="WHERE TO WATCH"
                active={tab === 'where'}
                onFocus={() => showTab('where')}
                testID="details-tab-where"
                tabRef={tabRef('where')}
              />
            )}
            <DetailsTab
              label="CAST & CREW"
              active={tab === 'cast'}
              onFocus={() => showTab('cast')}
              testID="details-tab-cast"
                tabRef={tabRef('cast')}
            />
            <DetailsTab
              label="OTHERS ALSO WATCHED"
              active={tab === 'also'}
              onFocus={() => showTab('also')}
              testID="details-tab-also"
                tabRef={tabRef('also')}
            />
          </View>
            </TVFocusGuideView>
          </View>

          <View style={styles.panel}>
            <PanelFocusContext.Provider value={scrolled}>
            {tab === 'where' && !isFree && data && <WhereToWatchPanel providers={data.providers} />}
            {tab === 'episodes' && data && hasEpisodes && (
              <EpisodesPanel
                tmdbId={tmdbId}
                seasons={data.seasonList}
                season={season}
                onSelectSeason={setSeason}
                onPlayEpisode={playEpisode}
                episodesFocusable={inPanel}
                onFocusCard={handleFocusCard}
              />
            )}
            {tab === 'cast' && data && <CastCrewPanel details={data} />}
            {tab === 'also' && data && (
              <AlsoWatchedPanel
                items={data.recommendations}
                onOpen={openRecommendation}
                registerCard={registerCard}
                onFocusCard={handleFocusCard}
              />
            )}
            </PanelFocusContext.Provider>
          </View>
        </ScrollView>

        {/* Small title pinned to the top once the hero has scrolled away. */}
        <Animated.View pointerEvents="none" style={[styles.pinned, { opacity: dim }]}>
          <Text style={styles.pinnedTitle} numberOfLines={1}>
            {title}
          </Text>
        </Animated.View>
      </Animated.View>
    </TVFocusGuideView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  fill: {
    ...StyleSheet.absoluteFillObject,
  },
  dimmer: {
    backgroundColor: 'rgba(11,11,15,0.8)',
  },
  hero: {
    height: HERO_HEIGHT,
    paddingHorizontal: SAFE_X,
    // The logo sits around mid-screen; the facts stack below it.
    paddingTop: Math.round(SCREEN_HEIGHT * LOGO_TOP),
    // Keep text on the dark left side, like Starz.
    paddingRight: px(760),
  },
  info: {
    flex: 1,
    // Roughly as wide as the facts line, so the logline stays over the dark left side.
    maxWidth: INFO_MAX_WIDTH,
  },
  // Fixed-height slot, logo bottom-aligned, so the facts start at the same place
  // whatever the logo's shape.
  logoSlot: {
    height: LOGO_MAX_HEIGHT,
    justifyContent: 'flex-end',
  },
  title: {
    color: colors.text,
    fontSize: px(64),
    fontWeight: '800',
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accent,
    borderRadius: px(6),
    paddingHorizontal: px(12),
    paddingVertical: px(4),
    marginTop: px(16),
  },
  badgeText: {
    color: colors.onAccent,
    fontSize: px(20),
    fontWeight: '800',
    letterSpacing: px(1),
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: px(16),
    marginTop: px(16),
    marginBottom: px(14),
  },
  chip: {
    borderWidth: px(2),
    borderColor: colors.textDim,
    borderRadius: px(6),
    paddingHorizontal: px(10),
    paddingVertical: px(2),
  },
  chipText: {
    color: colors.text,
    fontSize: px(22),
    fontWeight: '700',
  },
  meta: {
    color: colors.text,
    fontSize: px(24),
  },
  availability: {
    color: colors.accent,
    fontSize: px(26),
    fontWeight: '700',
    marginBottom: px(12),
  },
  overview: {
    color: colors.text,
    fontSize: px(24),
    lineHeight: px(34),
    marginBottom: px(12),
  },
  starringRow: {
    flexDirection: 'row',
    gap: px(10),
    marginBottom: px(20),
  },
  starring: {
    color: colors.text,
    fontSize: px(24),
    flexShrink: 1,
  },
  starringLabel: {
    color: colors.textDim,
    fontSize: px(24),
    fontWeight: '700',
  },
  errorNote: {
    color: '#ff8a80',
    fontSize: px(22),
    marginBottom: px(16),
  },
  // Pinned to the bottom of the hero, just above the tab row.
  buttonRow: {
    flexDirection: 'row',
    gap: px(24),
  },
  tabGuide: { flex: 1 },
  tabRowInner: { flexDirection: 'row' },
  buttons: {
    position: 'absolute',
    left: SAFE_X,
    bottom: px(100), // clear of the tab row's peek at the bottom of the screen
    flexDirection: 'row',
    gap: px(24),
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: SAFE_X,
    height: TAB_HEIGHT,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.3)',
  },
  panel: {
    paddingHorizontal: SAFE_X,
    paddingTop: px(32),
    paddingBottom: SAFE_Y,
    // Tall enough that the page can always scroll to SCROLL_Y.
    minHeight: SCREEN_HEIGHT - TABS_TOP_WHEN_SCROLLED - TAB_HEIGHT,
  },
  pinned: {
    position: 'absolute',
    top: SAFE_Y,
    left: SAFE_X,
    right: SAFE_X,
  },
  pinnedTitle: {
    color: colors.text,
    fontSize: px(34),
    fontWeight: '800',
  },
});
