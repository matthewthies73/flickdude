// src/features/player/PlayerScreen.tsx
// Plays one Internet Archive title (progressive MP4) with the Vega W3C media player.
//
// Flow: ask the Worker which file to play -> create a VideoPlayer, initialize() it,
// set src, play() -> render KeplerVideoView with that player. The view's built-in
// controls trapped focus on their speed menu, so they're off and PlayerControls draws
// the transport bar. We also handle loading, error and "ended".
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View, type ViewProps } from 'react-native';
import { KeplerVideoView, VideoPlayer } from '@amazon-devices/react-native-w3cmedia';
import type { PlayerScreenProps } from '../../navigation/types';
import { FocusableButton } from '../../components/FocusableButton';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import { colors } from '../../theme/colors';
import { useArchiveStream } from './hooks/useArchiveStream';
import { PlayerControls } from './PlayerControls';

// The package's types leave `style` off KeplerVideoView's props, but Amazon's own
// examples pass it (the component extends ViewProps). Widened here, in one place.
const VideoView = KeplerVideoView as React.ComponentType<
  React.ComponentProps<typeof KeplerVideoView> & ViewProps
>;

const SEEK_STEP_SECONDS = 30;
const HIDE_AFTER_MS = 5000;

type Phase = 'starting' | 'playing' | 'buffering' | 'failed';

export function PlayerScreen({ route, navigation }: PlayerScreenProps) {
  const { title, archiveId } = route.params;
  const stream = useArchiveStream(archiveId);

  const [player, setPlayer] = useState<VideoPlayer | null>(null);
  const [phase, setPhase] = useState<Phase>('starting');
  const [failure, setFailure] = useState<string | null>(null);
  // Bump to rebuild the player ("Try again").
  const [attempt, setAttempt] = useState(0);

  // Transport state, driven by the player's events.
  const [paused, setPaused] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);

  // Controls bar: fades out after a few seconds of no input, back on any press.
  const barOpacity = useRef(new Animated.Value(1)).current;
  const barVisible = useRef(true);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pausedRef = useRef(false);

  const fadeBar = useCallback(
    (visible: boolean) => {
      barVisible.current = visible;
      Animated.timing(barOpacity, { toValue: visible ? 1 : 0, duration: 200, useNativeDriver: true }).start();
    },
    [barOpacity],
  );

  // Show the bar and (re)start the hide timer. Never hides while paused.
  const revealBar = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    if (!barVisible.current) fadeBar(true);
    hideTimer.current = setTimeout(() => {
      if (!pausedRef.current) fadeBar(false);
    }, HIDE_AFTER_MS);
  }, [fadeBar]);

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  // Start the hide countdown when playback begins, even if nobody touches the remote.
  useEffect(() => {
    if (phase === 'playing') revealBar();
  }, [phase, revealBar]);

  const url = stream.data?.url;
  const fallbackUrl = stream.data?.fallbackUrl ?? null;

  // Created and released with the stream URL. The player is native, so it MUST be
  // released on the way out or the next playback can fail on a ~1 GB device.
  const triedFallback = useRef(false);
  useEffect(() => {
    if (!url) return;

    let cancelled = false;
    const video = new VideoPlayer();
    triedFallback.current = false;
    setPhase('starting');
    setFailure(null);
    setPosition(0);
    setDuration(0);
    setPaused(false);
    pausedRef.current = false;

    const start = (src: string) => {
      video.src = src;
      return video.play();
    };

    const onPlaying = () => setPhase('playing');
    const onPlay = () => {
      pausedRef.current = false;
      setPaused(false);
    };
    const onPause = () => {
      pausedRef.current = true;
      setPaused(true);
    };
    const onTime = () => setPosition(video.currentTime);
    const onDuration = () => {
      const d = video.duration;
      if (Number.isFinite(d) && d > 0) setDuration(d);
    };
    const onWaiting = () => setPhase('buffering');
    const onEnded = () => navigation.goBack();
    const onError = () => {
      // First failure: try the direct server URL once (the redirect can be the problem).
      if (fallbackUrl && !triedFallback.current) {
        triedFallback.current = true;
        start(fallbackUrl).catch(() => undefined); // a failure raises 'error' again
        return;
      }
      setFailure("This video couldn't be played.");
      setPhase('failed');
    };

    video.addEventListener('playing', onPlaying);
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('timeupdate', onTime);
    video.addEventListener('durationchange', onDuration);
    video.addEventListener('loadedmetadata', onDuration);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('ended', onEnded);
    video.addEventListener('error', onError);

    video
      .initialize() // Vega needs this before src / play
      .then(() => {
        if (cancelled) return;
        setPlayer(video);
        return start(url);
      })
      .catch(() => {
        if (cancelled) return;
        setFailure("The player couldn't start.");
        setPhase('failed');
      });

    return () => {
      cancelled = true;
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('timeupdate', onTime);
      video.removeEventListener('durationchange', onDuration);
      video.removeEventListener('loadedmetadata', onDuration);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('error', onError);
      setPlayer(null);
      video.pause();
      video.deinitialize().catch(() => undefined);
    };
  }, [url, fallbackUrl, attempt, navigation]);

  const retry = useCallback(() => {
    if (stream.isError) {
      stream.refetch();
    } else {
      setAttempt(n => n + 1);
    }
  }, [stream]);
  const goBack = useCallback(() => navigation.goBack(), [navigation]);

  // While the bar is hidden, the first press only brings it back.
  const guarded = useCallback(
    (action: () => void) => {
      if (!barVisible.current) {
        revealBar();
        return;
      }
      revealBar();
      action();
    },
    [revealBar],
  );

  const togglePlay = useCallback(() => {
    guarded(() => {
      if (!player) return;
      if (player.paused) {
        player.play().catch(() => undefined);
      } else {
        player.pause();
      }
    });
  }, [guarded, player]);

  const seekBy = useCallback(
    (seconds: number) => {
      guarded(() => {
        if (!player) return;
        const end = duration > 0 ? duration : Number.MAX_SAFE_INTEGER;
        player.currentTime = Math.min(Math.max(0, player.currentTime + seconds), end);
        setPosition(player.currentTime);
      });
    },
    [guarded, player, duration],
  );

  // Failure: the stream lookup (no playable video, offline) or the player itself.
  const lookupFailed = stream.isError;
  if (lookupFailed || phase === 'failed') {
    const message = lookupFailed
      ? "We couldn't find a playable video for this title."
      : (failure ?? "This video couldn't be played.");
    return (
      <View style={styles.center} testID="player-error">
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.message}>{message}</Text>
        {__DEV__ && lookupFailed ? <Text style={styles.debug}>{stream.error.message}</Text> : null}
        <View style={styles.buttons}>
          <FocusableButton
            label="Try again"
            variant="primary"
            testID="player-retry"
            hasTVPreferredFocus
            onPress={retry}
          />
          <FocusableButton label="Back" testID="player-back" onPress={goBack} />
        </View>
      </View>
    );
  }

  const showSpinner = phase === 'starting' || phase === 'buffering';

  return (
    <View style={styles.screen} testID="player-screen">
      {player && (
        <VideoView
          style={styles.video}
          videoPlayer={player}
          showControls={false} // our own PlayerControls below
          scalingmode="fit" // whole picture, with bars if needed (old films are 4:3)
        />
      )}

      {player && phase !== 'starting' && (
        <PlayerControls
          opacity={barOpacity}
          paused={paused}
          position={position}
          duration={duration}
          seekStep={SEEK_STEP_SECONDS}
          onTogglePlay={togglePlay}
          onSeekBy={seekBy}
          onBack={goBack}
          onUse={revealBar}
        />
      )}

      {showSpinner && (
        <View style={styles.overlay} pointerEvents="none" testID="player-loading">
          <ActivityIndicator size="large" color={colors.accent} />
          {phase === 'starting' && <Text style={styles.loadingTitle}>{title}</Text>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  video: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: px(20),
  },
  loadingTitle: {
    color: colors.text,
    fontSize: px(32),
    fontWeight: '700',
  },
  center: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SAFE_X,
    paddingVertical: SAFE_Y,
    gap: px(20),
  },
  title: {
    color: colors.text,
    fontSize: px(44),
    fontWeight: '800',
    textAlign: 'center',
  },
  message: {
    color: colors.textDim,
    fontSize: px(28),
    textAlign: 'center',
  },
  debug: {
    color: '#ff8a80',
    fontSize: px(20),
  },
  buttons: {
    flexDirection: 'row',
    gap: px(24),
    marginTop: px(16),
  },
});
