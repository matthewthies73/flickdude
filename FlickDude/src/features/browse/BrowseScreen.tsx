// src/features/browse/BrowseScreen.tsx
import React, { useCallback, useState } from 'react';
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
import { ContentRow, SIDE_PADDING } from './ContentRow';

const laneKey = (lane: Lane) => lane.id;

export function BrowseScreen() {
  const { data, isPending, isError, error, refetch } = useHome();

  // Stable across renders, so the memoized rows and cards don't re-render.
  // Later this becomes navigation.navigate('Details', { ... }).
  const handlePressItem = useCallback((item: LaneItem) => {
    console.log('Open details:', item.mediaType, item.tmdbId, item.title);
  }, []);

  const renderLane = useCallback<ListRenderItem<Lane>>(
    ({ item }) => <ContentRow lane={item} onPressItem={handlePressItem} />,
    [handlePressItem],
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
      accessibilityRole="button"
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
    fontSize: 40,
    fontWeight: '800',
    marginLeft: SIDE_PADDING,
    marginTop: 54, // TV safe area at the top (about 5% of 1080)
    marginBottom: 16,
  },
  listContent: {
    paddingBottom: 54,
  },
  message: {
    color: '#ffffff',
    fontSize: 32,
    marginBottom: 12,
  },
  detail: {
    color: '#999999',
    fontSize: 20,
    marginBottom: 24,
  },
  button: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#ffffff',
  },
  buttonFocused: {
    backgroundColor: '#ffffff',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '600',
  },
  buttonTextFocused: {
    color: '#0b0b0f',
  },
});
