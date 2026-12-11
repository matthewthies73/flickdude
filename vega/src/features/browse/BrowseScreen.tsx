// src/features/browse/BrowseScreen.tsx
// Browse is a vertical Carousel of lanes; each lane (ContentRow) is a horizontal Carousel of
// cards. Lanes can have different heights (laneLayouts.ts), which is why this is a Carousel
// and not a FlatList: it measures nothing itself, it is told.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Dimensions, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@amazon-devices/react-navigation__native';
import {
  Carousel,
  type CarouselRef,
  type CarouselRenderInfo,
  type CarouselSelectionChangeEvent,
} from '@amazon-devices/vega-carousel';
import type { Lane, LaneItem } from '../../types/curation';
import { useHome } from './hooks/useHome';
import { useLocalLanes } from './hooks/useLocalLanes';
import { ContentRow } from './ContentRow';
import { cardKey, fallbackCandidates, type FocusInfo } from './focusRestore';
import { prefetchTitleSoon } from '../details/prefetch';
import { applyFreeFilter } from '../../lib/freeOnly';
import { useSettings } from '../../stores/settings';
import { BrandHeader, HEADER_BOTTOM } from '../../components/BrandHeader';
import { FocusableButton } from '../../components/FocusableButton';
import type { BrowseScreenProps } from '../../navigation/types';
import { px } from '../../theme/layout';

const WINDOW = Dimensions.get('window');

// Focus is put back on the card you left this long after the screen returns (retried: the
// screen transition and the Carousel's re-draw both take a moment).
const RESTORE_FOCUS_DELAYS_MS = [50, 250, 600, 1200];

// Space between the bottom of the logo and the first lane's title, so the logo
// doesn't sit right on top of it.
const HEADER_GAP = px(28);
// The first lane starts below the logo and tagline in the top-left corner.
const FIRST_LANE_TOP = HEADER_BOTTOM + HEADER_GAP;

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

  // The header (logo + tagline) shows while the first lane is selected and hides once you
  // move down to the others.
  const [showHeader, setShowHeader] = useState(true);
  const handleSelectionChanged = useCallback(
    (event: CarouselSelectionChangeEvent) => setShowHeader(event.selectedIndex === 0),
    [],
  );

  // True once any card has EVER had focus. After that the first lane must not grab focus
  // again when rows are rebuilt (e.g. after returning from Details).
  const everFocusedRef = useRef(false);
  const preferInitialFocus = useCallback(() => !everFocusedRef.current, []);

  // Where focus was, the lanes' Carousels (to scroll them) and the mounted cards (to focus them).
  const lanesRef = useRef(lanes);
  lanesRef.current = lanes;
  const lastFocusedRef = useRef<FocusInfo | null>(null);
  const landedRef = useRef(false);
  const browseRef = useRef<CarouselRef<string> | null>(null);
  const laneRefs = useRef(new Map<string, CarouselRef<string>>()).current;
  const cardNodes = useRef(new Map<string, View>()).current;
  const registerLane = useCallback(
    (laneId: string, ref: CarouselRef<string> | null) => {
      if (ref) laneRefs.set(laneId, ref);
      else laneRefs.delete(laneId);
    },
    [laneRefs],
  );
  const registerCard = useCallback(
    (laneId: string, item: LaneItem, node: View | null) => {
      const k = `${laneId}|${cardKey(item)}`;
      if (node) cardNodes.set(k, node);
      else cardNodes.delete(k);
    },
    [cardNodes],
  );

  const handleFocusItem = useCallback((item: LaneItem, laneIndex: number, itemIndex: number) => {
    everFocusedRef.current = true;
    landedRef.current = true;
    const lane = lanesRef.current[laneIndex];
    if (lane) lastFocusedRef.current = { laneId: lane.id, laneIndex, itemKey: cardKey(item), itemIndex };
    // Resting on a card warms up its Details page (see prefetch.ts).
    prefetchTitleSoon(item.mediaType, item.tmdbId);
  }, []);

  // Stable across renders, so the memoized rows and cards don't re-render.
  const handlePressItem = useCallback(
    (item: LaneItem) => {
      navigation.navigate('Details', {
        tmdbId: item.tmdbId,
        mediaType: item.mediaType,
        title: item.title,
        playback: item.playback,
      });
    },
    [navigation],
  );

  // Back from Details (or any screen on top): put focus back on the card you left. The Carousels
  // are scrolled to it first, because a card that is not drawn cannot take focus. If that card is
  // gone (removed from My List, finished in Continue Watching) the nearest one is used.
  useFocusEffect(
    useCallback(() => {
      const info = lastFocusedRef.current;
      if (!info) return undefined; // first time here: the first lane takes focus by itself
      landedRef.current = false;
      const candidates = fallbackCandidates(lanesRef.current, info);
      const attempt = () => {
        if (landedRef.current) return;
        const wanted = candidates[0];
        if (!wanted) return;
        const laneIndex = lanesRef.current.findIndex(l => l.id === wanted.laneId);
        const lane = lanesRef.current[laneIndex];
        if (!lane) return;
        browseRef.current?.scrollTo(laneIndex, false);
        laneRefs.get(wanted.laneId)?.scrollTo(
          lane.items.findIndex(i => cardKey(i) === wanted.itemKey),
          false,
        );
        // The wanted card, else any mounted candidate.
        for (const c of candidates) {
          const node = cardNodes.get(`${c.laneId}|${c.itemKey}`);
          if (node) {
            node.focus();
            return;
          }
        }
      };
      const timers = RESTORE_FOCUS_DELAYS_MS.map(d => setTimeout(attempt, d));
      return () => timers.forEach(clearTimeout);
    }, [laneRefs, cardNodes]),
  );

  // The device-local lanes (Continue Watching, My List) come and go, and their cards change, while another
  // screen (Details, the Player) is on top. Patching the Carousel for that left lanes duplicated and
  // half drawn, so when the lanes or those cards change the whole list is rebuilt (the key below) and
  // you are taken to the TOP: that is where those lanes are added and removed. Focus goes to the first
  // card when you return (the focus effect above). Server lanes are never part of the key.
  const laneSetKey = useMemo(
    () =>
      lanes
        .map(l => (l.id.startsWith('local-') ? `${l.id}:${l.items.map(cardKey).join(',')}` : l.id))
        .join('|'),
    [lanes],
  );
  const shownKeyRef = useRef<string | null>(null);
  if (shownKeyRef.current !== null && shownKeyRef.current !== laneSetKey) {
    const first = lanes[0];
    lastFocusedRef.current = first?.items[0]
      ? { laneId: first.id, laneIndex: 0, itemKey: cardKey(first.items[0]), itemIndex: 0 }
      : null;
  }
  shownKeyRef.current = laneSetKey;
  const startLane = 0;
  // A rebuilt list starts on its first lane, so the header shows.
  useEffect(() => setShowHeader(true), [laneSetKey]);

  // The Carousel gets lanes through an adapter instead of an array.
  const dataAdapter = useMemo(
    () => ({
      getItem: (i: number) => lanes[i],
      getItemCount: () => lanes.length,
      getItemKey: (info: CarouselRenderInfo<Lane>) => info.item?.id,
      notifyDataError: () => false,
    }),
    [lanes],
  );

  const renderLane = useCallback(
    ({ item, index }: CarouselRenderInfo<Lane>) => (
      <ContentRow
        lane={item}
        index={index}
        topSpace={index === 0 ? FIRST_LANE_TOP : 0}
        onPressItem={handlePressItem}
        onFocusItem={handleFocusItem}
        registerLane={registerLane}
        registerCard={registerCard}
        preferInitialFocus={preferInitialFocus}
        startIndex={lastFocusedRef.current?.laneId === item.id ? lastFocusedRef.current.itemIndex : 0}
      />
    ),
    [handlePressItem, handleFocusItem, registerLane, registerCard, preferInitialFocus],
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
      <Carousel<Lane>
        key={laneSetKey}
        initialStartIndex={startLane}
        ref={browseRef}
        uniqueId="browse-lanes"
        orientation="vertical"
        dataAdapter={dataAdapter}
        renderItem={renderLane}
        itemStyle={{ itemPadding: 0, pressedItemScaleFactor: 1, selectedItemScaleFactor: 1 }}
        // The selected lane scrolls to the top, like the old list did.
        selectionStrategy="pinned"
        pinnedSelectedItemOffset="0%"
        renderedItemsCount={5}
        numOffsetItems={1}
        onSelectionChanged={handleSelectionChanged}
        // A vertical Carousel needs a fixed height.
        containerStyle={{ width: WINDOW.width, height: WINDOW.height }}
        testID="browse-carousel"
      />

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
  center: {
    alignItems: 'center',
    justifyContent: 'center',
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
