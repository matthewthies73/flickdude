// src/features/player/PlayerScreen.tsx
// Plays one Internet Archive title (progressive MP4) with the Vega W3C media player.
//
// Flow: ask the Worker which file to play -> create a VideoPlayer, initialize() it,
// set src, play() -> render KeplerVideoView with that player. The view's built-in
// controls trapped focus on their speed menu, so they're off and PlayerControls draws
// the bottom bar and PlayerIcons the center play/pause icon and the skip flashes. We also
// handle loading, error and "ended".
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, BackHandler, Pressable, StyleSheet, Text, View, type ViewProps } from 'react-native';
import { useTVEventHandler } from '@amazon-devices/react-native-kepler';
import { KeplerVideoView, VideoPlayer } from '@amazon-devices/react-native-w3cmedia';
import type { PlayerScreenProps } from '../../navigation/types';
import { FocusableButton } from '../../components/FocusableButton';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import { colors } from '../../theme/colors';
import { useArchiveStream } from './hooks/useArchiveStream';
import { PlayerControls } from './PlayerControls';
import { PlayPauseIcon, SeekFlash, type SeekSignal } from './PlayerIcons';
import { advanceScrub, HOLD_GAP_MS, SCRUB_AFTER_MS, SCRUB_IDLE_MS, scrubTier } from './scrub';
import { useProgress } from '../../stores/progress';

// The package's types leave `style` off KeplerVideoView's props, but Amazon's own
// examples pass it (the component extends ViewProps). Widened here, in one place.
const VideoView = KeplerVideoView as React.ComponentType<
  React.ComponentProps<typeof KeplerVideoView> & ViewProps
>;

const SEEK_STEP_SECONDS = 10;
const HIDE_AFTER_MS = 5000;
// While playing, save the position this often (it is also saved on pause and on exit).
const SAVE_EVERY_MS = 30_000;

type Phase = 'starting' | 'playing' | 'buffering' | 'failed';

export function PlayerScreen({ route, navigation }: PlayerScreenProps) {
  const { title: showTitle, archiveId, item, startAt, episode } = route.params;
  // "Show  S1 E2" on the loading and error screens.
  const title = episode ? `${showTitle}  S${episode.season} E${episode.number}` : showTitle;
  const episodeRef = useRef(episode);
  // Refs: the player effect must not restart if these change identity.
  const itemRef = useRef(item);
  const startAtRef = useRef(startAt);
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
  // The video surface and the progress bar are the two focusable things.
  const surfaceRef = useRef<View>(null);
  const progressRef = useRef<View>(null);
  const [barFocused, setBarFocused] = useState(false);
  const barFocusedRef = useRef(false);
  // Where the last skip is heading. The player takes a moment to seek, and until it lands its
  // clock still reports the old time; showing that makes the indicator jump back and forth.
  // While a seek is pending we show (and skip from) this target instead.
  const pendingSeek = useRef<number | null>(null);
  const pendingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Set while the user is scrubbing (holding Left/Right on the bar, or rewind / fast-forward).
  const scrubRef = useRef<{ target: number; last: number; wasPlaying: boolean } | null>(null);
  const [scrubTarget, setScrubTarget] = useState<number | null>(null);
  // Which way and how fast (1 to 3 = x10, x30, x60), for the arrows on the bar.
  const [scrubMeta, setScrubMeta] = useState<{ dir: 1 | -1; tier: 1 | 2 | 3 }>({ dir: 1, tier: 1 });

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
      if (pausedRef.current || scrubRef.current) return;
      fadeBar(false);
      surfaceRef.current?.focus(); // hidden bar: focus goes back to the video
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
    let resumed = false;

    // Remember where we are (ignored if barely started, forgotten if finished).
    const save = () => {
      try {
        const d = video.duration;
        useProgress.getState().record(itemRef.current, video.currentTime, Number.isFinite(d) ? d : 0, episodeRef.current);
      } catch {
        // the player may already be torn down
      }
    };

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
      save();
    };
    const onTime = () => {
      const target = pendingSeek.current;
      if (target !== null) {
        if (Math.abs(video.currentTime - target) > 2) return; // still on its way: ignore the old clock
        pendingSeek.current = null; // landed
      }
      setPosition(video.currentTime);
    };
    const onDuration = () => {
      const d = video.duration;
      if (Number.isFinite(d) && d > 0) setDuration(d);
    };
    // Once the length is known, jump to the resume point (once).
    const onMeta = () => {
      onDuration();
      const at = startAtRef.current;
      if (at !== undefined && at > 0 && !resumed) {
        resumed = true;
        video.currentTime = at;
      }
    };
    const onWaiting = () => setPhase('buffering');
    const onEnded = () => {
      if (episodeRef.current) {
        const d = video.duration;
        useProgress.getState().finishEpisode(itemRef.current, episodeRef.current, Number.isFinite(d) ? d : 0);
      } else {
        useProgress.getState().clear(itemRef.current.mediaType, itemRef.current.tmdbId);
      }
      navigation.goBack();
    };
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
    video.addEventListener('loadedmetadata', onMeta);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('ended', onEnded);
    video.addEventListener('error', onError);

    const saveTimer = setInterval(() => {
      try {
        if (!video.paused) save();
      } catch {
        // not ready yet
      }
    }, SAVE_EVERY_MS);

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
      clearInterval(saveTimer);
      save(); // before the player is released
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('timeupdate', onTime);
      video.removeEventListener('durationchange', onDuration);
      video.removeEventListener('loadedmetadata', onMeta);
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

  // The actual transport actions. Both the on-screen buttons and the remote's media
  // keys use them.
  const doTogglePlay = useCallback(() => {
    if (!player) return;
    if (player.paused) {
      player.play().catch(() => undefined);
    } else {
      player.pause();
    }
  }, [player]);

  // Jump to `seconds`, and hold that as the shown time until the player catches up.
  const seekTo = useCallback(
    (seconds: number) => {
      if (!player) return;
      const end = duration > 0 ? duration : Number.MAX_SAFE_INTEGER;
      const target = Math.min(Math.max(0, seconds), end);
      player.currentTime = target;
      pendingSeek.current = target;
      if (pendingTimer.current) clearTimeout(pendingTimer.current);
      pendingTimer.current = setTimeout(() => (pendingSeek.current = null), 2000); // never stuck
      setPosition(target);
    },
    [player, duration],
  );
  const doSeekBy = useCallback(
    (seconds: number) => {
      if (!player) return;
      seekTo((pendingSeek.current ?? player.currentTime) + seconds); // chain from the target
    },
    [player, seekTo],
  );

  // Left / Right (and the remote's rewind / fast-forward keys): skip, and flash an icon.
  const [seekSignal, setSeekSignal] = useState<SeekSignal | null>(null);
  const seekCount = useRef(0);
  const skip = useCallback(
    (direction: 1 | -1) => {
      revealBar();
      doSeekBy(direction * SEEK_STEP_SECONDS);
      seekCount.current += 1;
      setSeekSignal({ dir: direction > 0 ? 'forward' : 'back', id: seekCount.current, seconds: SEEK_STEP_SECONDS });
    },
    [revealBar, doSeekBy],
  );
  // --- Scrubbing: hold Left/Right on the progress bar, or the remote's rewind / fast-forward ---
  // A tap skips 10 s. Holding past SCRUB_AFTER_MS switches to scrubbing: playback pauses, a
  // target time moves faster the longer the key is held (scrub.ts), and letting go jumps there
  // and resumes if it was playing. The video itself is only touched at the end.
  const hold = useRef<{ dir: 1 | -1; startedAt: number; lastAt: number } | null>(null);
  const scrubIdleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const endScrub = useCallback(
    (commit: boolean) => {
      if (scrubIdleTimer.current) clearTimeout(scrubIdleTimer.current);
      scrubIdleTimer.current = null;
      hold.current = null;
      const scrub = scrubRef.current;
      if (!scrub || !player) return;
      scrubRef.current = null;
      setScrubTarget(null);
      if (commit) seekTo(scrub.target);
      if (scrub.wasPlaying) player.play().catch(() => undefined);
      revealBar();
    },
    [player, seekTo, revealBar],
  );

  const handleDirection = useCallback(
    (dir: 1 | -1, action: number, canScrub: boolean) => {
      if (!player) return;
      if (action === 1) {
        endScrub(true); // key released
        hold.current = null;
        return;
      }
      const now = Date.now();
      let h = hold.current;
      const first = !h || h.dir !== dir || now - h.lastAt > HOLD_GAP_MS;
      if (first) {
        if (scrubRef.current) endScrub(true);
        h = { dir, startedAt: now, lastAt: now };
      } else if (h) {
        h.lastAt = now;
      }
      hold.current = h;
      const held = h ? now - h.startedAt : 0;

      if (!canScrub) {
        skip(dir); // on the video itself every press is a 10 s skip
        return;
      }
      if (first) {
        skip(dir); // the first press is a plain skip; scrubbing only starts if it is held
      } else if (held >= SCRUB_AFTER_MS) {
        revealBar();
        let scrub = scrubRef.current;
        if (!scrub) {
          scrub = { target: pendingSeek.current ?? player.currentTime, last: now, wasPlaying: !player.paused };
          scrubRef.current = scrub;
          if (scrub.wasPlaying) player.pause();
        }
        scrub.target = advanceScrub(scrub.target, dir, held, now - scrub.last, duration);
        scrub.last = now;
        setScrubTarget(scrub.target);
        const tier = scrubTier(held);
        if (tier !== 0) setScrubMeta({ dir, tier });
        // If the key-up never arrives, end the scrub when the key events stop.
        if (scrubIdleTimer.current) clearTimeout(scrubIdleTimer.current);
        scrubIdleTimer.current = setTimeout(() => endScrub(true), SCRUB_IDLE_MS);
      }
    },
    [player, duration, skip, endScrub, revealBar],
  );

  // The center button: pause / play at once (the bar comes up with it). While scrubbing it
  // jumps to the scrub target instead.
  const pressCenter = useCallback(() => {
    if (scrubRef.current) {
      endScrub(true);
      return;
    }
    revealBar();
    doTogglePlay();
  }, [revealBar, doTogglePlay, endScrub]);

  useEffect(
    () => () => {
      if (scrubIdleTimer.current) clearTimeout(scrubIdleTimer.current);
      if (pendingTimer.current) clearTimeout(pendingTimer.current);
    },
    [],
  );

  // Back: scrubbing -> cancel it. Bar hidden -> only bring the bar up. Bar showing -> leave the
  // player (back to wherever we came from, normally Details). Not while the error screen is
  // up: there Back just leaves.
  const canHandleBackRef = useRef(false);
  canHandleBackRef.current = player !== null && phase !== 'failed' && !stream.isError;
  const endScrubRef = useRef(endScrub);
  endScrubRef.current = endScrub;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canHandleBackRef.current) return false;
      if (scrubRef.current) {
        endScrubRef.current(false);
        return true;
      }
      if (!barVisible.current) {
        revealBar();
        return true;
      }
      return false; // the navigator goes back
    });
    return () => sub.remove();
  }, [revealBar]);

  // Remote keys. Down / Up move focus between the video and the progress bar (the bar comes up
  // first if it is hidden). Left / Right and the remote's rewind / fast-forward skip or scrub;
  // the D-pad only scrubs while the progress bar has focus. The remote's Play/Pause acts at once.
  // Key-down repeats while a key is held; key-up (action 1) ends a scrub.
  useTVEventHandler(event => {
    if (!player) return;
    const action = event.eventKeyAction ?? 0;
    if (__DEV__ && action === 0) console.log(`[player] remote key: ${event.eventType} (action ${event.eventKeyAction})`);
    // Event names vary by remote and OS build ('playpause', 'play_pause', 'playPause'...),
    // so compare them lowercased with punctuation removed.
    const type = String(event.eventType ?? '').toLowerCase().replace(/[^a-z]/g, '');
    switch (type) {
      case 'left':
        handleDirection(-1, action, barFocusedRef.current);
        return;
      case 'right':
        handleDirection(1, action, barFocusedRef.current);
        return;
      case 'rewind':
      case 'skipbackward':
      case 'mediarewind':
        handleDirection(-1, action, true);
        return;
      case 'forward':
      case 'fastforward':
      case 'skipforward':
      case 'mediafastforward':
        handleDirection(1, action, true);
        return;
    }
    if (action !== 0) return;
    switch (type) {
      case 'playpause':
      case 'play':
      case 'pause':
      case 'mediaplaypause':
      case 'mediaplay':
      case 'mediapause':
        pressCenter();
        break;
      case 'down':
        revealBar();
        progressRef.current?.focus();
        break;
      case 'up':
        if (barFocusedRef.current) surfaceRef.current?.focus();
        revealBar();
        break;
    }
  });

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

      {/* The one focusable thing: it keeps focus (and so the remote's keys) in the player,
          and the center button presses it. */}
      <Pressable
        ref={surfaceRef}
        style={StyleSheet.absoluteFill}
        hasTVPreferredFocus
        onPress={pressCenter}
        aria-label={paused ? 'Play' : 'Pause'}
        testID="player-surface"
      />

      {player && phase !== 'starting' && (
        <>
          <PlayerControls
            opacity={barOpacity}
            position={scrubTarget ?? position}
            duration={duration}
            scrubbing={scrubTarget !== null}
            scrubDir={scrubMeta.dir}
            scrubTier={scrubMeta.tier}
            focused={barFocused}
            barRef={progressRef}
            onFocus={() => {
              barFocusedRef.current = true;
              setBarFocused(true);
              revealBar();
            }}
            onBlur={() => {
              barFocusedRef.current = false;
              setBarFocused(false);
            }}
            onPress={pressCenter}
          />
          <Animated.View pointerEvents="none" style={[styles.centerIcon, { opacity: barOpacity }]}>
            {scrubTarget === null && (phase === 'playing' || paused) ? <PlayPauseIcon paused={paused} /> : null}
          </Animated.View>
          <SeekFlash signal={seekSignal} />
        </>
      )}

      {showSpinner && (
        <View style={styles.overlay} pointerEvents="none" testID="player-loading">
          <ActivityIndicator size="large" color={colors.accent} style={styles.spinner} />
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
  // The native "large" spinner is far too big at this screen scale; shrink it (no size prop on Vega).
  spinner: { transform: [{ scale: 0.5 }] },
  centerIcon: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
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
