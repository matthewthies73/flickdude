// src/components/BrandHeader.tsx
// The top-left banner: the app logo with a short tagline to its right.
// It floats above the content, fades out when `visible` goes false and back in
// when it turns true, and never takes focus.

import React, { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { fonts } from '../theme/fonts';
import { px, SAFE_X, SAFE_Y } from '../theme/layout';
import { CONTENT_LEFT } from '../features/shell/metrics';
import type { Tagline } from '../types/curation';

// assets/image/flickdude_wordmark.png is 840 x 150, cropped tight to the letters
// (no transparent margin), so its left edge lines up exactly with the lane
// titles. Keep this ratio if the file is replaced.
const LOGO_WIDTH = px(280);
const LOGO_HEIGHT = Math.round((LOGO_WIDTH * 150) / 840);

// Space between the logo and the text (design px, 16 to 20).
const GAP = px(18);

/** Space the banner occupies from the top edge. Lanes keep clear of it. */
export const HEADER_BOTTOM = SAFE_Y + LOGO_HEIGHT;

const FADE_MS = 250;

type Props = {
  visible: boolean;
  tagline?: Tagline | undefined;
};

export function BrandHeader({ visible, tagline }: Props) {
  const opacity = useRef(new Animated.Value(visible ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: FADE_MS,
      useNativeDriver: true,
    }).start();
  }, [visible, opacity]);

  return (
    // pointerEvents none: purely decorative, so it can never intercept a press or focus.
    <Animated.View pointerEvents="none" style={[styles.wrap, { opacity }]} testID="browse-header">
      <Image aria-label="TODO"
        source={require('../../assets/image/flickdude_wordmark.png')}
        style={styles.logo}
        resizeMode="contain"
        accessible={false}
        testID="browse-logo"
      />

      {tagline ? (
        // One line: quote then attribution. Two sibling Texts, not one nested Text
        // (nested text is unreliable on Vega).
        <View style={styles.tagline} testID="browse-tagline">
          <Text style={styles.quote} numberOfLines={1} testID="browse-tagline-quote">
            {`“${tagline.quote}”`}
          </Text>
          {tagline.attribution ? (
            <Text style={styles.attribution} testID="browse-tagline-attribution">
              {`— ${tagline.attribution}`}
            </Text>
          ) : null}
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: SAFE_Y,
    left: CONTENT_LEFT,
    right: SAFE_X,
    flexDirection: 'row',
    alignItems: 'center', // text sits level with the middle of the logo
  },
  logo: {
    width: LOGO_WIDTH,
    height: LOGO_HEIGHT,
  },
  tagline: {
    flex: 1, // takes the rest of the row
    flexDirection: 'row',
    alignItems: 'baseline', // the smaller attribution sits on the quote's baseline
    marginLeft: GAP,
  },
  quote: {
    color: '#ffffff', // white for now
    fontSize: px(24),
    fontStyle: 'italic',
    fontWeight: '600',
    flexShrink: 1, // if the quote is ever too long it is cut with "...", never wrapped
  },
  attribution: {
    color: '#ffffff',
    fontFamily: fonts.attribution,
    fontSize: px(22),
    marginLeft: px(12),
    flexShrink: 0, // the attribution is never the part that gets cut
  },
});
