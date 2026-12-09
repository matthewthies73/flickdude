// src/features/details/DetailsScreen.tsx
import React, { useCallback } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import type { DetailsScreenProps } from '../../navigation/types';
import { backdropUrl } from '../../utils/imageUrl';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import type { TitleDetails } from '../../types/tmdb';
import { useTitleDetails } from './hooks/useTitleDetails';
import { FocusableButton } from '../../components/FocusableButton';

// 148 -> "2h 28m", 45 -> "45m"
function formatRuntime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function buildMeta(d: TitleDetails): string {
  const parts: string[] = [];
  if (d.year) parts.push(String(d.year));
  if (d.mediaType === 'tv' && d.seasons) {
    parts.push(`${d.seasons} season${d.seasons > 1 ? 's' : ''}`);
  } else if (d.runtimeMinutes) {
    parts.push(formatRuntime(d.runtimeMinutes));
  }
  if (d.genres.length > 0) parts.push(d.genres.slice(0, 3).join(', '));
  return parts.join('  ·  ');
}

export function DetailsScreen({ route, navigation }: DetailsScreenProps) {
  const { tmdbId, mediaType, title, playback } = route.params;
  const isFree = playback.type === 'archive';

  const { data, isPending, isError, error } = useTitleDetails(mediaType, tmdbId);

  const handlePlay = useCallback(() => {
    if (playback.type === 'archive') {
      console.log('Play from Archive:', playback.id); // PlayerScreen comes later
    }
  }, [playback]);

  const handleBack = useCallback(() => navigation.goBack(), [navigation]);

  const backdrop = data ? backdropUrl(data.backdropPath) : null;

  // Meta line: always something sensible, whatever state the request is in.
  const meta = data
    ? buildMeta(data)
    : mediaType === 'movie'
      ? 'Movie'
      : 'TV series';

  return (
    <TVFocusGuideView
      style={styles.screen}
      testID="details-screen"
      trapFocusUp
      trapFocusDown
      trapFocusLeft
      trapFocusRight
    >
      <View style={styles.hero} testID="details-hero">
        {backdrop && (
          <Image aria-label="TODO" source={{ uri: backdrop }} style={styles.heroImage} resizeMode="cover" />
        )}
        <View style={styles.heroShade} />
      </View>

      <View style={styles.content}>
        <View style={styles.info}>
          {/* Title comes from the route params, so it's on screen instantly. */}
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>

          <View style={styles.metaRow}>
            <Text style={styles.meta} testID="details-meta">
              {meta}
            </Text>
            {isPending && <ActivityIndicator size="small" color="#aaaaaa" />}
          </View>

          <Text style={[styles.availability, isFree && styles.free]}>
            {isFree ? 'Free on Internet Archive' : 'Where to watch'}
          </Text>

          {data && data.overview !== '' && (
            <Text style={styles.overview} numberOfLines={3} testID="details-overview">
              {data.overview}
            </Text>
          )}

          {isError && (
            <Text style={styles.errorNote} testID="details-error">
              Couldn't load details.
              {__DEV__ ? `  (${error.message})` : ''}
            </Text>
          )}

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

        {/* Phase later: ProviderButtons for non-free titles, CastRow */}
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
  hero: {
    height: px(420),
    backgroundColor: '#1a1a22',
    overflow: 'hidden',
  },
  heroImage: {
    ...StyleSheet.absoluteFillObject,
  },
  heroShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(11,11,15,0.35)',
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: SAFE_X,
    paddingTop: px(28),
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
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: px(12),
    marginBottom: px(12),
  },
  meta: {
    color: '#aaaaaa',
    fontSize: px(24),
  },
  availability: {
    color: '#ffffff',
    fontSize: px(26),
    fontWeight: '600',
    marginBottom: px(16),
  },
  free: {
    color: '#4cd964',
  },
  overview: {
    color: '#dddddd',
    fontSize: px(24),
    lineHeight: px(34),
    marginBottom: px(24),
  },
  errorNote: {
    color: '#ff8a80',
    fontSize: px(22),
    marginBottom: px(24),
  },
  buttons: {
    flexDirection: 'row',
    gap: px(24),
  },
});