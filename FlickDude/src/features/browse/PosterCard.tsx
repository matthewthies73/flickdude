// src/features/browse/PosterCard.tsx
import React, { memo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { LaneItem } from '../../types/curation';
import { posterUrl } from '../../utils/imageUrl';

// Exported so ContentRow can use them for spacing and FlashList sizing.
export const POSTER_WIDTH = 200;
export const POSTER_HEIGHT = 300;

type Props = {
  item: LaneItem;
  onPress?: (item: LaneItem) => void;
};

function PosterCardBase({ item, onPress }: Props) {
  // Focus is local UI state. It never goes in Zustand or TanStack Query.
  const [focused, setFocused] = useState(false);

  const uri = posterUrl(item.posterPath);
  const isFree = item.playback.type === 'archive';

  const handlePress = () => {
    if (onPress) {
      onPress(item);
    } else {
      console.log('Pressed:', item.title); // until Details exists
    }
  };

  return (
    <Pressable
      testID={`poster-${item.tmdbId}`}
      accessibilityRole="button"
      aria-label={isFree ? `${item.title}, free to watch` : item.title}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={handlePress}
      style={[styles.card, focused && styles.cardFocused]}
    >
      {uri ? (
        <Image source={{ uri }} style={styles.image} resizeMode="cover" />
      ) : (
        <View style={[styles.image, styles.placeholder]}>
          <Text style={styles.placeholderText} numberOfLines={3}>
            {item.title}
          </Text>
        </View>
      )}

      {isFree && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>FREE</Text>
        </View>
      )}
    </Pressable>
  );
}

// memo: when focus moves, only the two cards whose focus changed re-render,
// not every card in every row.
export const PosterCard = memo(PosterCardBase);

const styles = StyleSheet.create({
  card: {
    width: POSTER_WIDTH,
    height: POSTER_HEIGHT,
    borderRadius: 8,
    borderWidth: 4,
    borderColor: 'transparent', // always 4 px, so focus doesn't shift the layout
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
  },
  cardFocused: {
    borderColor: '#ffffff',
    transform: [{ scale: 1.08 }],
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    backgroundColor: '#333333',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  placeholderText: {
    color: '#ffffff',
    fontSize: 22,
    textAlign: 'center',
  },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#e50914',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
