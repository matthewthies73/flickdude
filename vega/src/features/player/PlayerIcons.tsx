// src/features/player/PlayerIcons.tsx
// The icons drawn over the video: a big play/pause icon in the middle, and a brief
// "back 10 / forward 10" flash. Drawn with plain Views (no icon font or image files).
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { px } from '../../theme/layout';
import { colors } from '../../theme/colors';

const ICON_BG = 'rgba(0,0,0,0.45)';

/** Shows what pressing the center button will do: a triangle while paused, bars while playing. */
export function PlayPauseIcon({ paused }: { paused: boolean }) {
  return (
    <View style={styles.circle} testID="player-play-pause-icon">
      {paused ? (
        <View style={styles.play} />
      ) : (
        <View style={styles.pauseBars}>
          <View style={styles.pauseBar} />
          <View style={styles.pauseBar} />
        </View>
      )}
    </View>
  );
}

export type SeekSignal = { dir: 'back' | 'forward'; id: number; seconds: number };

const FLASH_MS = 700;

/** Flashes on the left (back) or right (forward) side each time `signal.id` changes. */
export function SeekFlash({ signal }: { signal: SeekSignal | null }) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!signal) return;
    opacity.stopAnimation();
    opacity.setValue(1);
    Animated.timing(opacity, { toValue: 0, duration: FLASH_MS, delay: 150, useNativeDriver: true }).start();
  }, [signal, opacity]);

  if (!signal) return null;
  const back = signal.dir === 'back';
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.flash, back ? styles.flashLeft : styles.flashRight, { opacity }]}
      testID="player-seek-flash"
    >
      <View style={styles.circle}>
        <View style={styles.chevrons}>
          <View style={back ? styles.chevronBack : styles.chevronForward} />
          <View style={back ? styles.chevronBack : styles.chevronForward} />
        </View>
      </View>
      <Text style={styles.seconds}>{signal.seconds}</Text>
    </Animated.View>
  );
}

const SIZE = px(130);
const styles = StyleSheet.create({
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: ICON_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  play: {
    width: 0,
    height: 0,
    marginLeft: px(10), // a triangle looks off-center otherwise
    borderLeftWidth: px(44),
    borderTopWidth: px(28),
    borderBottomWidth: px(28),
    borderLeftColor: colors.text,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  pauseBars: { flexDirection: 'row', gap: px(14) },
  pauseBar: { width: px(14), height: px(54), borderRadius: px(3), backgroundColor: colors.text },
  flash: {
    position: 'absolute',
    top: '50%',
    marginTop: -SIZE / 2 - px(20),
    alignItems: 'center',
    gap: px(6),
  },
  flashLeft: { left: '14%' },
  flashRight: { right: '14%' },
  chevrons: { flexDirection: 'row' },
  chevronBack: {
    width: 0,
    height: 0,
    borderRightWidth: px(26),
    borderTopWidth: px(18),
    borderBottomWidth: px(18),
    borderRightColor: colors.text,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  chevronForward: {
    width: 0,
    height: 0,
    borderLeftWidth: px(26),
    borderTopWidth: px(18),
    borderBottomWidth: px(18),
    borderLeftColor: colors.text,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  seconds: { color: colors.text, fontSize: px(30), fontWeight: '700' },
});
