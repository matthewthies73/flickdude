// src/features/browse/BrowseScreen.tsx
import React, { RefObject, useCallback, useRef, useState } from 'react';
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
import { ContentRow } from './ContentRow';
import { BrandHeader, HEADER_BOTTOM } from '../../components/BrandHeader';
import { FocusableButton } from '../../components/FocusableButton';
import type { BrowseScreenProps } from '../../navigation/types';
import { useFocusEffect } from '@amazon-devices/react-navigation__core';
import { px } from '../../theme/layout';

const laneKey = (lane: Lane) => lane.id;

// The header may hide once the list has scrolled at least this far.
const HEADER_HIDE_OFFSET = px(40);

// Space between the bottom of the logo and the first lane's title, so the logo
// doesn't sit right on top of it.
const HEADER_GAP = px(28);

// Top margin for the first lane: clears the logo and tagline in the top-left corner.
const ListHeader = () => <View style={styles.listHeader} />;

export function BrowseScreen({ navigation }: BrowseScreenProps) {
  const { data, isPending, isError, error, refetch } = useHome();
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

  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (event.nativeEvent.contentOffset.y < HEADER_HIDE_OFFSET) {
      setShowHeader(true);
    } else if (focusedLaneRef.current !== 0) {
      setShowHeader(false);
    }
  }, []);

  const handleFocusItem = useCallback((ref: RefObject<View | null>, laneIndex: number) => {
    lastFocusedRef.current = ref;

    if (laneIndex === focusedLaneRef.current) return; // moving within the same lane
    focusedLaneRef.current = laneIndex;

    // Entering the first lane: show the header and scroll all the way back to the
    // top (focus alone only scrolls far enough to show the row, which would leave
    // the header space above it scrolled off).
    if (laneIndex === 0) {
      setShowHeader(true);
      requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }));
    }
  }, []);

  // Runs every time Browse becomes the active screen (including after Back).
  useFocusEffect(
    useCallback(() => {
      // Wait one frame so the screen is back on top before moving focus.
      const id = requestAnimationFrame(() => {
        lastFocusedRef.current?.current?.focus();
      });
      return () => cancelAnimationFrame(id);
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
      <ContentRow lane={item} index={index} onPressItem={handlePressItem} onFocusItem={handleFocusItem} />
    ),
    [handlePressItem, handleFocusItem],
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

  if (data.lanes.length === 0) {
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
          data={data.lanes}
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
