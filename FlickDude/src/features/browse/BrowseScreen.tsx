// src/features/browse/BrowseScreen.tsx
import React, { RefObject, useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ListRenderItem,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import type { Lane, LaneItem } from '../../types/curation';
import { useHome } from './hooks/useHome';
import { useLocalLanes } from './hooks/useLocalLanes';
import { ContentRow } from './ContentRow';
import { prefetchTitleSoon } from '../details/prefetch';
import { applyFreeFilter } from '../../lib/freeOnly';
import { useSettings } from '../../stores/settings';
import { fallbackCandidates, type FocusInfo } from './focusRestore';
import { BrandHeader, HEADER_BOTTOM } from '../../components/BrandHeader';
import { FocusableButton } from '../../components/FocusableButton';
import type { BrowseScreenProps } from '../../navigation/types';
import { useFocusEffect } from '@amazon-devices/react-navigation__core';
import { px } from '../../theme/layout';

const laneKey = (lane: Lane) => lane.id;

// The header may hide once the list has scrolled at least this far.
const HEADER_HIDE_OFFSET = px(40);
// A lane's card row must sit at least this far below the top of the screen so its title
// (about px(40) tall, plus margin) shows above it.
const TITLE_ROOM = px(90);
// Wait for the focus scroll to settle before measuring where the card ended up.
const NUDGE_DELAY_MS = 175; // changed from 300

// When Browse comes back (e.g. from Details), try to put focus back on the last card at
// these times (ms after it becomes active). Later tries only run if earlier ones failed.
const RESTORE_FOCUS_DELAYS_MS = [50, 250, 600, 1200];

// Space between the bottom of the logo and the first lane's title, so the logo
// doesn't sit right on top of it.
const HEADER_GAP = px(28);

// Top margin for the first lane: clears the logo and tagline in the top-left corner.
const ListHeader = () => <View style={styles.listHeader} />;

export function BrowseScreen({ navigation }: BrowseScreenProps) {
  const { data, isPending, isError, error, refetch } = useHome();
  // Device-local lanes (Continue Watching, My List) go ahead of the server's lanes.
  const localLanes = useLocalLanes();
  const serverLanes = data?.lanes;
  const showNonFree = useSettings(s => s.showNonFree);
  const lanes = useMemo(
    () => applyFreeFilter([...localLanes, ...(serverLanes ?? [])], showNonFree),
    [localLanes, serverLanes, showNonFree],
  );
  const lanesRef = useRef(lanes); // for the focus-restore timers, which outlive a render
  lanesRef.current = lanes;
  // A ref, not state: remembering focus must not re-render the screen.
  const lastFocusedRef = useRef<RefObject<View | null> | null>(null);
  const listRef = useRef<FlatList<Lane>>(null);

  // The header (logo + tagline) is visible at the top of the list and hidden
  // once you've scrolled down. Two signals decide it, because neither alone works:
  //  - hide: only when the list has really scrolled AND focus is below the first
  //    lane. (Hiding on focus alone leaves a blank gap when the list hasn't moved.)
  //  - show: whenever focus enters the first lane, or the list is back near the top.
  //    (Scroll events alone miss the last "back at 0" event, leaving it hidden.)
  const [showHeader, setShowHeader] = useState(true);
  const focusedLaneRef = useRef(0);
  // True once any card has taken focus since Browse last became active. Stops the
  // focus-restore retries below.
  const focusLandedRef = useRef(false);
  // True once any card has EVER had focus. After that, the first card must not grab it
  // again when cards are rebuilt (e.g. after returning from Details).
  const everFocusedRef = useRef(false);
  const preferInitialFocus = useCallback(() => !everFocusedRef.current, []);
  // The first card of the first lane: where focus goes if the card you left is gone
  // (e.g. you removed the only title from My List, so its lane disappeared).
  const firstCardRef = useRef<View | null>(null);
  // What we know about the card that last had focus, and every card currently mounted
  // (by lane + card key), so focus can go to its nearest neighbour if it is removed.
  const lastFocusInfoRef = useRef<FocusInfo | null>(null);
  const mountedCardsRef = useRef(new Map<string, View>());
  const registerCard = useCallback((laneId: string, itemKey: string, node: View | null) => {
    const key = `${laneId}|${itemKey}`;
    if (node) mountedCardsRef.current.set(key, node);
    else mountedCardsRef.current.delete(key);
  }, []);

  const scrollYRef = useRef(0);
  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollYRef.current = event.nativeEvent.contentOffset.y;
    if (event.nativeEvent.contentOffset.y < HEADER_HIDE_OFFSET) {
      setShowHeader(true);
    } else if (focusedLaneRef.current !== 0) {
      setShowHeader(false);
    }
  }, []);

  const handleFocusItem = useCallback((ref: RefObject<View | null>, info: FocusInfo) => {
    const laneIndex = info.laneIndex;
    lastFocusedRef.current = ref;
    lastFocusInfoRef.current = info;
    focusLandedRef.current = true;
    everFocusedRef.current = true;
    // Resting on a card warms up its Details page (see prefetch.ts).
    prefetchTitleSoon(info.itemKey.startsWith('tv-') ? 'tv' : 'movie', Number(info.itemKey.slice(info.itemKey.indexOf('-') + 1)));

    if (laneIndex === focusedLaneRef.current) return; // moving within the same lane
    const movedUp = laneIndex < focusedLaneRef.current;
    focusedLaneRef.current = laneIndex;

    // Moving UP: focus alone scrolls just far enough to show the card row, which can leave
    // the lane's title cut off above it. Once that scroll settles, nudge the list down by
    // only as much as the title needs (nothing if it is already visible).
    if (movedUp && laneIndex > 0) {
      setTimeout(() => {
        ref.current?.measureInWindow((_x, y) => {
          const missing = TITLE_ROOM - y; // how far the card row sits above where it should
          if (missing > 0) {
            listRef.current?.scrollToOffset({ offset: Math.max(0, scrollYRef.current - missing), animated: true });
          }
        });
      }, NUDGE_DELAY_MS);
    }

    // Entering the first lane: show the header and scroll all the way back to the
    // top (focus alone only scrolls far enough to show the row, which would leave
    // the header space above it scrolled off).
    if (laneIndex === 0) {
      setShowHeader(true);
      requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }));
    }
  }, []);

  // Runs every time Browse becomes the active screen (including after Back).
  //
  // This fires when the back transition STARTS, while Details still covers the
  // screen and traps focus, so a single focus() call is lost (the card ends up
  // with no highlight). Retry a few times, with growing delays, until a card
  // reports that it took focus.
  useFocusEffect(
    useCallback(() => {
      focusLandedRef.current = false;
      const timers = RESTORE_FOCUS_DELAYS_MS.map((delay, i) =>
        setTimeout(() => {
          if (focusLandedRef.current) return;
          // 1) the card you left; 2) if it's gone, its nearest remaining neighbour;
          // 3) failing that, the first card.
          let node: View | null = lastFocusedRef.current?.current ?? null;
          let which = 'remembered card';
          if (!node && lastFocusInfoRef.current) {
            for (const c of fallbackCandidates(lanesRef.current, lastFocusInfoRef.current)) {
              const found = mountedCardsRef.current.get(`${c.laneId}|${c.itemKey}`);
              if (found) {
                node = found;
                which = 'nearest remaining card';
                break;
              }
            }
          }
          if (!node) {
            node = firstCardRef.current;
            which = 'first card';
          }
          if (__DEV__) console.log(`[browse] restore focus, try ${i + 1}: ${node ? which : 'nothing to focus'}`);
          node?.focus();
        }, delay),
      );
      return () => timers.forEach(clearTimeout);
    }, []),
  );


  // Stable across renders, so the memoized rows and cards don't re-render.
  // Later this becomes navigation.navigate('Details', { ... }).
  const handlePressItem = useCallback((item: LaneItem) => {
    console.log('Open details:', item.mediaType, item.tmdbId, item.title);
    navigation.navigate('Details', {
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      title: item.title,
      playback: item.playback,
    });
  }, []);

  const renderLane = useCallback<ListRenderItem<Lane>>(
    ({ item, index }) => (
      <ContentRow
        lane={item}
        index={index}
        onPressItem={handlePressItem}
        onFocusItem={handleFocusItem}
        preferInitialFocus={preferInitialFocus}
        firstCardRef={firstCardRef}
        registerCard={registerCard}
      />
    ),
    [handlePressItem, handleFocusItem, preferInitialFocus, registerCard],
  );

  if (isPending) {
    return (
      <View style={[styles.screen, styles.center]} testID="browse-loading">
        <ActivityIndicator size="large" color="#ffffff" />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={[styles.screen, styles.center]} testID="browse-error">
        <Text style={styles.message}>Couldn't load the home screen.</Text>
        {__DEV__ && <Text style={styles.detail}>{error.message}</Text>}
        <FocusableButton
          testID="browse-retry"
          label="Try again"
          hasTVPreferredFocus
          onPress={() => refetch()}
        />
      </View>
    );
  }

  if (lanes.length === 0) {
    return (
      <View style={[styles.screen, styles.center]} testID="browse-empty">
        <Text style={styles.message}>Nothing to show yet.</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen} testID="browse-screen">
      {/* autoFocus: the first card gets focus when the screen opens. */}
      <TVFocusGuideView autoFocus style={styles.fill}>
        <FlatList
          ref={listRef}
          data={lanes}
          keyExtractor={laneKey}
          renderItem={renderLane}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          ListHeaderComponent={ListHeader}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        />
      </TVFocusGuideView>

      {/* Declared last so it floats above the lanes. */}
      <BrandHeader visible={showHeader} tagline={data.tagline} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0b0b0f',
  },
  fill: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  listHeader: {
    height: HEADER_BOTTOM + HEADER_GAP,
  },
  listContent: {
    paddingBottom: px(54),
  },
  message: {
    color: '#ffffff',
    fontSize: px(32),
    marginBottom: px(12),
  },
  detail: {
    color: '#999999',
    fontSize: px(20),
    marginBottom: px(24),
  },
});
