// src/features/browse/BrowseScreen.tsx
import React, { RefObject, useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ListRenderItem,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import type { Lane, LaneItem } from '../../types/curation';
import { useHome } from './hooks/useHome';
import { ContentRow } from './ContentRow';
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
        <RetryButton onPress={() => refetch()} />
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

// Small local button. It's the only focusable thing on the error screen,
// so it gets focus on its own.
function RetryButton({ onPress }: { onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      testID="browse-retry"
      accessibilityHint="TODO"
      role="button"
      aria-label={"TODO"}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[styles.button, focused && styles.buttonFocused]}
    >
      <Text style={[styles.buttonText, focused && styles.buttonTextFocused]}>Try again</Text>
    </Pressable>
  );
}

/*
export function BrowseScreen({ navigation }: BrowseScreenProps) {
  navigation.navigate('Details', {
    tmdbId: item.tmdbId,
    mediaType: item.mediaType,
    title: item.title,
    playback: item.playback,
  });
  // navigation.navigate('Detail', ...) or a missing tmdbId → compile error
}


*/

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
  button: {
    paddingHorizontal: px(32),
    paddingVertical: px(14),
    borderRadius: px(8),
    borderWidth: px(3),
    borderColor: '#ffffff',
  },
  buttonFocused: {
    backgroundColor: '#ffffff',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: px(24),
    fontWeight: '600',
  },
  buttonTextFocused: {
    color: '#0b0b0f',
  },
});
