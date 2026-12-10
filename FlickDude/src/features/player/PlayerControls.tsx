// src/features/player/PlayerControls.tsx
// Our own transport bar: progress, times and four buttons. (The player's built-in
// controls trapped focus on their speed menu, and Amazon expects VideoPlayer apps
// to supply their own anyway.)
//
// The bar stays mounted when hidden (opacity 0) so focus never gets lost. While it
// is hidden, the first button press only brings it back (see `onUse`).
import React from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { FocusableButton } from '../../components/FocusableButton';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import { colors } from '../../theme/colors';

// 3725 -> "1:02:05", 125 -> "2:05"
export function formatTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(sec)}` : `${m}:${two(sec)}`;
}

type Props = {
  opacity: Animated.Value;
  paused: boolean;
  position: number;
  duration: number; // 0 until known
  seekStep: number; // seconds
  onTogglePlay: () => void;
  onSeekBy: (seconds: number) => void;
  onBack: () => void;
  /** Any focus change or press: the screen uses it to show the bar and restart its hide timer. */
  onUse: () => void;
};

export function PlayerControls({
  opacity,
  paused,
  position,
  duration,
  seekStep,
  onTogglePlay,
  onSeekBy,
  onBack,
  onUse,
}: Props) {
  const fraction = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;

  return (
    <Animated.View style={[styles.bar, { opacity }]} testID="player-controls">
      <View style={styles.progressRow}>
        <Text style={styles.time}>{formatTime(position)}</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
        </View>
        <Text style={styles.time}>{duration > 0 ? formatTime(duration) : '--:--'}</Text>
      </View>

      <View style={styles.buttons}>
        <FocusableButton label="Back" testID="player-back" onFocus={onUse} onPress={onBack} />
        <FocusableButton
          label={`-${seekStep}s`}
          testID="player-rewind"
          onFocus={onUse}
          onPress={() => onSeekBy(-seekStep)}
        />
        <FocusableButton
          label={paused ? 'Play' : 'Pause'}
          variant="primary"
          testID="player-toggle"
          hasTVPreferredFocus
          onFocus={onUse}
          onPress={onTogglePlay}
        />
        <FocusableButton
          label={`+${seekStep}s`}
          testID="player-forward"
          onFocus={onUse}
          onPress={() => onSeekBy(seekStep)}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: SAFE_X,
    paddingBottom: SAFE_Y,
    paddingTop: px(60),
    gap: px(24),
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
  track: {
    flex: 1,
    height: px(8),
    borderRadius: px(4),
    backgroundColor: 'rgba(255,255,255,0.3)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.accent,
  },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: px(24),
  },
});
