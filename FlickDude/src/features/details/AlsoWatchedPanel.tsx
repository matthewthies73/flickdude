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
};

export function AlsoWatchedPanel({ items, onOpen }: Props) {
  if (items.length === 0) {
    return <Text style={styles.empty}>No similar titles yet.</Text>;
  }
  return (
    <View style={styles.grid} testID="details-also-watched">
      {items.map(item => (
        <LandscapeCard key={`${item.mediaType}-${item.tmdbId}`} item={item} onPress={onOpen} />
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
