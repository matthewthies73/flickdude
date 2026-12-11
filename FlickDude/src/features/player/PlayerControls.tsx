// src/features/player/PlayerControls.tsx
// The bottom bar: elapsed time, progress, total time. No buttons: the center button (or the
// remote's Play/Pause) toggles playback, Left/Right skip 10 s, and Back brings this bar up or
// leaves (see PlayerScreen). The progress bar itself takes focus (Down from the video, Up to
// return); while it has focus, holding Left/Right scrubs (see scrub.ts).
import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import { colors } from '../../theme/colors';
import { formatTime } from '../../utils/formatTime';

type Props = {
  opacity: Animated.Value;
  /** Where the thumb sits: the scrub target while scrubbing, else the playback position. */
  position: number;
  duration: number; // 0 until known
  scrubbing: boolean;
  focused: boolean;
  barRef: React.Ref<View>;
  onFocus: () => void;
  onBlur: () => void;
  onPress: () => void;
};

export function PlayerControls({ opacity, position, duration, scrubbing, focused, barRef, onFocus, onBlur, onPress }: Props) {
  const fraction = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;
  const active = focused || scrubbing;

  return (
    <Animated.View style={[styles.bar, { opacity }]} testID="player-controls">
      <Pressable
        ref={barRef}
        testID="player-progress"
        aria-label="Progress"
        onFocus={onFocus}
        onBlur={onBlur}
        onPress={onPress}
        style={styles.progressRow}
      >
        <Text style={styles.time}>{formatTime(position)}</Text>
        <View style={styles.trackWrap}>
          <View style={[styles.track, active && styles.trackActive]}>
            <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
          </View>
          {active && (
            <View style={[styles.thumbAnchor, { left: `${fraction * 100}%` }]}>
              <View style={styles.thumb} />
              {scrubbing && (
                <View style={styles.bubble}>
                  <Text style={styles.bubbleText}>{formatTime(position)}</Text>
                </View>
              )}
            </View>
          )}
        </View>
        <Text style={styles.time}>{duration > 0 ? formatTime(duration) : '--:--'}</Text>
      </Pressable>
    </Animated.View>
  );
}

const THUMB = px(30);
const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: SAFE_X,
    paddingBottom: SAFE_Y,
    paddingTop: px(60),
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: px(20),
  },
  time: {
    color: colors.text,
    fontSize: px(26),
    fontWeight: '600',
    minWidth: px(110),
    textAlign: 'center',
  },
  trackWrap: {
    flex: 1,
    height: THUMB,
    justifyContent: 'center',
  },
  track: {
    height: px(8),
    borderRadius: px(4),
    backgroundColor: 'rgba(255,255,255,0.3)',
    overflow: 'hidden',
  },
  trackActive: {
    height: px(14),
    borderRadius: px(7),
  },
  fill: {
    height: '100%',
    backgroundColor: colors.accent,
  },
  // Zero-width anchor at the playhead; the thumb and time bubble hang off it.
  thumbAnchor: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: colors.text,
    borderWidth: px(5),
    borderColor: colors.accent,
  },
  bubble: {
    position: 'absolute',
    bottom: THUMB + px(8),
    width: px(160),
    alignItems: 'center',
    paddingVertical: px(6),
    borderRadius: px(8),
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  bubbleText: { color: colors.text, fontSize: px(30), fontWeight: '700' },
});
