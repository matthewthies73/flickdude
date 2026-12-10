// src/features/details/DetailsScreen.tsx
// Starz-style layout: a full-bleed backdrop with the title, facts and buttons
// at the bottom-left, and a tab row peeking in at the bottom. Focusing a tab
// (or anything below it) scrolls the page up to show "Cast & Crew" or
// "Others also watched".
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import type { DetailsScreenProps } from '../../navigation/types';
import { backdropUrl, logoUrl } from '../../utils/imageUrl';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import { colors } from '../../theme/colors';
import type { Recommendation, TitleDetails } from '../../types/tmdb';
import { useTitleDetails } from './hooks/useTitleDetails';
import { FocusableButton } from '../../components/FocusableButton';
import { DetailsTab, TAB_HEIGHT } from './DetailsTab';
import { CastCrewPanel } from './CastCrewPanel';
import { AlsoWatchedPanel } from './AlsoWatchedPanel';

type TabId = 'cast' | 'also';

const SCREEN_HEIGHT = Dimensions.get('window').height;
// How much of the tab row shows before the user scrolls.
const TAB_PEEK = px(130);
const HERO_HEIGHT = SCREEN_HEIGHT - TAB_PEEK;
// Where the tab row sits (from the top of the screen) once scrolled.
const TABS_TOP_WHEN_SCROLLED = px(200);
const SCROLL_Y = HERO_HEIGHT - TABS_TOP_WHEN_SCROLLED;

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

export function DetailsScreen({ route, navigation }: DetailsScreenProps) {
  const { tmdbId, mediaType, title, playback } = route.params;
  const isFree = playback.type === 'archive';

  const { data, isPending, isError, error } = useTitleDetails(mediaType, tmdbId);

  const scrollRef = useRef<ScrollView>(null);
  const [tab, setTab] = useState<TabId>('cast');
  const [scrolled, setScrolled] = useState(false);

  // Dim the backdrop and show the small pinned title while scrolled.
  const dim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(dim, {
      toValue: scrolled ? 1 : 0,
      duration: 250,
      useNativeDriver: true,
    }).start();
  }, [scrolled, dim]);

  const scrollTo = useCallback((y: number) => {
    scrollRef.current?.scrollTo({ y, animated: true });
    setScrolled(y > 0);
  }, []);

  const showTab = useCallback(
    (id: TabId) => {
      setTab(id);
      scrollTo(SCROLL_Y);
    },
    [scrollTo],
  );

  const handlePlay = useCallback(() => {
    if (playback.type === 'archive') {
      navigation.navigate('Player', { title, archiveId: playback.id });
    }
  }, [playback, navigation, title]);

  const handleBack = useCallback(() => navigation.goBack(), [navigation]);
  const toTop = useCallback(() => scrollTo(0), [scrollTo]);

  const openRecommendation = useCallback(
    (r: Recommendation) => {
      navigation.push('Details', {
        tmdbId: r.tmdbId,
        mediaType: r.mediaType,
        title: r.title,
        playback: { type: 'providers' },
      });
    },
    [navigation],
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
      {/* Fixed layers behind the page: backdrop, scrims, and the scrolled-state dimmer. */}
      {backdrop && (
        <Image
          aria-label={`${title} backdrop`}
          source={{ uri: backdrop }}
          style={styles.fill}
          resizeMode="cover"
          testID="details-backdrop"
        />
      )}
      {/* One baked scrim (left + bottom + radial), screen-proportioned and drawn with
          cover: Vega ignores resizeMode="stretch", so tiny stretched gradients don't work. */}
      <Image source={require('../../../assets/image/scrim.png')} style={styles.fill} resizeMode="cover" />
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
            {isPending && <ActivityIndicator size="small" color={colors.textDim} />}
          </View>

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

          <View style={styles.buttons}>
            {isFree && (
              <FocusableButton
                label="Play"
                variant="primary"
                testID="details-play"
                hasTVPreferredFocus
                onFocus={toTop}
                onPress={handlePlay}
              />
            )}
            <FocusableButton
              label="Back"
              testID="details-back"
              hasTVPreferredFocus={!isFree}
              onFocus={toTop}
              onPress={handleBack}
            />
          </View>
        </View>

        <View style={styles.tabRow}>
          <DetailsTab
            label="CAST & CREW"
            active={tab === 'cast'}
            onFocus={() => showTab('cast')}
            testID="details-tab-cast"
          />
          <DetailsTab
            label="OTHERS ALSO WATCHED"
            active={tab === 'also'}
            onFocus={() => showTab('also')}
            testID="details-tab-also"
          />
        </View>

        <View style={styles.panel}>
          {tab === 'cast' && data && <CastCrewPanel details={data} />}
          {tab === 'also' && data && (
            <AlsoWatchedPanel items={data.recommendations} onOpen={openRecommendation} />
          )}
        </View>
      </ScrollView>

      {/* Small title pinned to the top once the hero has scrolled away. */}
      <Animated.View pointerEvents="none" style={[styles.pinned, { opacity: dim }]}>
        <Text style={styles.pinnedTitle} numberOfLines={1}>
          {title}
        </Text>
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
  buttons: {
    position: 'absolute',
    left: SAFE_X,
    bottom: px(28),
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
