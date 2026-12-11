// src/features/details/LandscapeCard.tsx
// A rounded 16:9 thumbnail with the title underneath, for "Others also watched".
import React, { useContext, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Recommendation } from '../../types/tmdb';
import { backdropUrl } from '../../utils/imageUrl';
import { px } from '../../theme/layout';
import { colors } from '../../theme/colors';
import { PanelFocusContext } from './panelFocus';

export const CARD_WIDTH = px(412);
export const CARD_HEIGHT = Math.round((CARD_WIDTH * 9) / 16);

type Props = {
  item: Recommendation;
  onPress: (item: Recommendation) => void;
  /** So the screen can put focus back on this card after returning to it. */
  cardRef?: React.Ref<View> | undefined;
  onFocusCard?: ((item: Recommendation) => void) | undefined;
};

export function LandscapeCard({ item, onPress, cardRef, onFocusCard }: Props) {
  const [focused, setFocused] = useState(false);
  const focusable = useContext(PanelFocusContext);
  const uri = backdropUrl(item.backdropPath);
  return (
    <Pressable
      ref={cardRef}
      focusable={focusable}
      testID={`also-${item.mediaType}-${item.tmdbId}`}
      accessibilityRole="button"
      aria-label={item.title}
      onFocus={() => {
        setFocused(true);
        onFocusCard?.(item);
      }}
      onBlur={() => setFocused(false)}
      onPress={() => onPress(item)}
      style={styles.card}
    >
      <View style={[styles.frame, focused && styles.frameFocused]}>
        {uri && <Image source={{ uri }} style={styles.image} resizeMode="cover" />}
      </View>
      <Text style={[styles.title, focused && styles.titleFocused]} numberOfLines={1}>
        {item.title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
  },
  frame: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: px(14),
    overflow: 'hidden',
    backgroundColor: '#1a1a22',
    borderWidth: px(4),
    borderColor: 'transparent',
  },
  frameFocused: {
    borderColor: colors.accent,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  title: {
    color: colors.textDim,
    fontSize: px(22),
    marginTop: px(8),
  },
  titleFocused: {
    color: colors.text,
  },
});
