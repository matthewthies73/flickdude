// src/features/browse/BrowseScreen.tsx
import React, { RefObject, useCallback, useRef } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ListRenderItem,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import type { Lane, LaneItem } from '../../types/curation';
import { useHome } from './hooks/useHome';
import { ContentRow } from './ContentRow';
import { FocusableButton } from '../../components/FocusableButton';
import type { BrowseScreenProps } from '../../navigation/types';
import { useFocusEffect } from '@amazon-devices/react-navigation__core';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';

const laneKey = (lane: Lane) => lane.id;

export function BrowseScreen({ navigation }: BrowseScreenProps) {
  const { data, isPending, isError, error, refetch } = useHome();
  // A ref, not state: remembering focus must not re-render the screen.
  const lastFocusedRef = useRef<RefObject<View | null> | null>(null);
  const handleFocusItem = useCallback((ref: RefObject<View | null>) => {
    lastFocusedRef.current = ref;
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
    ({ item }) => <ContentRow lane={item} onPressItem={handlePressItem} onFocusItem={handleFocusItem} />,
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
      <Text style={styles.brand}>FlickDude</Text>

      {/* autoFocus: the first card gets focus when the screen opens. */}
      <TVFocusGuideView autoFocus style={styles.fill}>
        <FlatList
          data={data.lanes}
          keyExtractor={laneKey}
          renderItem={renderLane}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        />
      </TVFocusGuideView>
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
  brand: {
    color: '#ffffff',
    fontSize: px(40),
    fontWeight: '800',
    marginLeft: SAFE_X,
    marginTop: SAFE_Y, // TV safe area at the top (about 5% of 1080)
    marginBottom: px(16),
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
