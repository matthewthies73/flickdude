// src/features/details/DetailsScreen.tsx
import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import type { DetailsScreenProps } from '../../navigation/types';
import { FocusableButton } from '../../components/PressableButton';
import { Dimensions, PixelRatio } from 'react-native';
import { px } from '../../theme/layout';

const SAFE_X = 96; // TV safe area, same as the Browse rows
const SAFE_Y = 54;

export function DetailsScreen({ route, navigation }: DetailsScreenProps) {
  const { tmdbId, mediaType, title, playback } = route.params;
  const isFree = playback.type === 'archive';
  console.log('window', Dimensions.get('window'), 'ratio', PixelRatio.get());

  const handlePlay = useCallback(() => {
    // Narrowing: inside this check TypeScript knows playback has an `id`.
    if (playback.type === 'archive') {
      console.log('Play from Archive:', playback.id); // PlayerScreen comes later
    }
  }, [playback]);

  const handleBack = useCallback(() => navigation.goBack(), [navigation]);

  return (
    // Trap focus on all sides: Browse is still mounted under this screen,
    // and focus must never move to its hidden cards.
    <TVFocusGuideView
      style={styles.screen}
      testID="details-screen"
      trapFocusUp
      trapFocusDown
      trapFocusLeft
      trapFocusRight
    >
      {/* Phase C: Hero with backdropUrl(...) goes here */}
      <View style={styles.heroPlaceholder} />

      <View style={styles.content}>
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>

          {/* Phase C: year, runtime/seasons, genres from TMDB */}
          <Text style={styles.meta}>
            {mediaType === 'movie' ? 'Movie' : 'TV series'}
            {__DEV__ ? `  ·  TMDB ${tmdbId}` : ''}
          </Text>

          <Text style={[styles.availability, isFree && styles.free]}>
            {isFree ? 'Free on Internet Archive' : 'Where to watch'}
          </Text>

          {/* Phase C: overview text goes here */}

          <View style={styles.buttons}>
            {isFree && (
              <FocusableButton
                label="Play"
                variant="primary"
                testID="details-play"
                hasTVPreferredFocus
                onPress={handlePlay}
              />
            )}
            <FocusableButton
              label="Back"
              testID="details-back"
              hasTVPreferredFocus={!isFree}
              onPress={handleBack}
            />
          </View>
        </View>

        {/* Phase C: ProviderButtons for non-free titles */}
        <View style={styles.providersPlaceholder} />
      </View>
    </TVFocusGuideView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0b0b0f',
  },
  heroPlaceholder: {
    height: '40%',
    backgroundColor: '#1a1a22',
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: SAFE_X,
    paddingTop: px(32),
    paddingBottom: SAFE_Y,
  },
  info: {
    flex: 3,
    paddingRight: px(48),
  },
  providersPlaceholder: {
    flex: 2,
  },
  title: {
    color: '#ffffff',
    fontSize: px(56),
    fontWeight: '800',
    marginBottom: px(8),
  },
  meta: {
    color: '#aaaaaa',
    fontSize: px(24),
    marginBottom: px(16),
  },
  availability: {
    color: '#ffffff',
    fontSize: px(26),
    fontWeight: '600',
    marginBottom: px(32),
  },
  free: {
    color: '#4cd964',
  },
  buttons: {
    flexDirection: 'row',
    gap: px(24),
  },
});