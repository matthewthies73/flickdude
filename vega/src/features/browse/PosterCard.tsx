// src/features/browse/PosterCard.tsx
import React, { memo, RefObject, useCallback, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { LaneItem } from '../../types/curation';
import { posterUrl } from '../../utils/imageUrl';
import { px } from '../../theme/layout';
import { colors } from '../../theme/colors';
import { useProgress } from '../../stores/progress';
import { progressFraction, titleKey } from '../../stores/rules';

// Exported so ContentRow can use them for spacing and FlashList sizing.
export const POSTER_WIDTH = px(200);
export const POSTER_HEIGHT = px(300);

type Props = {
  item: LaneItem;
  // "| undefined" because ContentRow passes its own optional props straight through.
  onPress?: ((item: LaneItem) => void) | undefined;
  onFocusItem?: ((ref: RefObject<View | null>, item: LaneItem) => void) | undefined;
  // Tells the screen when this card is on screen (node) or gone (null).
  registerCard?: ((item: LaneItem, node: View | null) => void) | undefined;
  // Only the very first card on Browse sets this: it gets focus when the screen opens.
  // (Vega applies it on first mount only.)
  hasTVPreferredFocus?: boolean | undefined;
  // Lets the screen keep a handle on this card (used for the first card, as a fallback
  // focus target when the card you left no longer exists).
  cardRef?: { current: View | null } | undefined;
  // Card size for lanes that are not the default poster layout (see laneLayouts.ts).
  /** Show a thin bar for how far you are (the Continue Watching lane). */
  showProgress?: boolean | undefined;
  width?: number | undefined;
  height?: number | undefined;
};

function PosterCardBase({ item, onPress, onFocusItem, hasTVPreferredFocus, cardRef, registerCard, width, height, showProgress }: Props) {
  // A number, so only a card whose own progress changed re-renders.
  const fraction = useProgress(s => {
    if (!showProgress) return 0;
    const e = s.entries[titleKey(item.mediaType, item.tmdbId)];
    return e ? progressFraction(e.positionSec, e.durationSec) : 0;
  });
  // Preferred focus is a one-time request. Once this card has had focus, switch it off
  // (a memoized card never re-renders on its own, so the native side would otherwise
  // keep re-applying it, e.g. when coming back from Details).
  const [preferred, setPreferred] = useState(hasTVPreferredFocus ?? false);
  // Focus is local UI state. It never goes in Zustand or TanStack Query.
  const [focused, setFocused] = useState(false);
  const ref = useRef<View>(null);
  // Both our own ref and the screen's (if given) point at this card.
  const setRefs = useCallback(
    (node: View | null) => {
      ref.current = node;
      if (cardRef) cardRef.current = node;
      registerCard?.(item, node);
    },
    [cardRef, registerCard, item],
  );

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
    <Pressable accessibilityHint="button"
      ref={setRefs}
      testID={`poster-${item.mediaType}-${item.tmdbId}`}
      accessibilityRole="button"
      hasTVPreferredFocus={preferred}
      aria-label={isFree ? `${item.title}, free to watch` : item.title}
      onFocus={() => {
        setFocused(true);
        if (preferred) setPreferred(false);
        onFocusItem?.(ref, item);
      }}
      onBlur={() => setFocused(false)}
      onPress={handlePress}
      style={[
        styles.card,
        width !== undefined && { width },
        height !== undefined && { height },
        focused && styles.cardFocused,
      ]}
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

      {fraction > 0 && (
        <View style={styles.track} testID="poster-progress">
          <View style={[styles.fill, { width: `${Math.round(fraction * 100)}%` }]} />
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
    borderRadius: px(8),
    borderWidth: px(4),
    borderColor: 'transparent', // always 4 px, so focus doesn't shift the layout
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
  },
  cardFocused: {
    borderColor: '#ffffff',
    transform: [{ scale: 1.06 }],
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    backgroundColor: '#333333',
    alignItems: 'center',
    justifyContent: 'center',
    padding: px(12),
  },
  placeholderText: {
    color: '#ffffff',
    fontSize: px(22),
    textAlign: 'center',
  },
  track: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: px(8),
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.accent,
  },
  badge: {
    position: 'absolute',
    top: px(8),
    left: px(8),
    backgroundColor: colors.accent,
    borderRadius: px(4),
    paddingHorizontal: px(8),
    paddingVertical: px(2),
  },
  badgeText: {
    color: colors.onAccent,
    fontSize: px(16),
    fontWeight: '700',
  },
});
