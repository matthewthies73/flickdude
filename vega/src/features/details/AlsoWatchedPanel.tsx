// src/features/details/AlsoWatchedPanel.tsx
// A 4x2 grid (at most 8 titles; the Worker sends no more). Not a long list,
// so there's nothing here to virtualize.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Recommendation } from '../../types/tmdb';
import { LandscapeCard } from './LandscapeCard';
import { px } from '../../theme/layout';
import { colors } from '../../theme/colors';

type Props = {
  items: Recommendation[];
  onOpen: (item: Recommendation) => void;
  /** Hands the screen each card's node (null on unmount), keyed by cardId. */
  registerCard?: ((id: string, node: View | null) => void) | undefined;
  onFocusCard?: ((item: Recommendation) => void) | undefined;
};

export const cardId = (r: Recommendation) => `${r.mediaType}-${r.tmdbId}`;

export function AlsoWatchedPanel({ items, onOpen, registerCard, onFocusCard }: Props) {
  if (items.length === 0) {
    return <Text style={styles.empty}>No similar titles yet.</Text>;
  }
  return (
    <View style={styles.grid} testID="details-also-watched">
      {items.map(item => (
        <LandscapeCard
          key={cardId(item)}
          item={item}
          onPress={onOpen}
          cardRef={node => registerCard?.(cardId(item), node)}
          onFocusCard={onFocusCard}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: px(24),
    rowGap: px(20),
  },
  empty: {
    color: colors.textDim,
    fontSize: px(26),
  },
});
