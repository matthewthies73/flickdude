// src/features/details/EpisodesPanel.tsx
// The "Episodes" tab for TV: a season picker, then the season's episodes as a row of cards
// (still, "1. Name", runtime, a thin progress bar). An episode with no free copy is listed
// but dimmed, and pressing it does nothing.
import React, { useContext, useEffect, useRef, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import type { SeasonSummary } from '../../types/tmdb';
import type { Episode } from '../../types/season';
import { useSeason } from './hooks/useSeason';
import { useProgress } from '../../stores/progress';
import { episodeKey } from '../../stores/rules';
import { backdropUrl } from '../../utils/imageUrl';
import { px } from '../../theme/layout';
import { colors } from '../../theme/colors';
import { PanelFocusContext } from './panelFocus';

const CARD_WIDTH = px(412);
const CARD_HEIGHT = Math.round((CARD_WIDTH * 9) / 16);
const GAP = px(24);

type Props = {
  tmdbId: number;
  seasons: SeasonSummary[];
  season: number;
  onSelectSeason: (season: number) => void;
  onPlayEpisode: (season: number, episode: Episode) => void;
  /** Hands the screen a card's node (null on unmount), keyed by "s<season>e<episode>". */
  registerCard?: ((id: string, node: View | null) => void) | undefined;
  onFocusCard?: (() => void) | undefined;
  /** False while a tab has focus: the episode cards can only be reached through the seasons. */
  episodesFocusable?: boolean | undefined;
};

export const episodeCardId = (season: number, episode: number) => `s${season}e${episode}`;

export function EpisodesPanel({ tmdbId, seasons, season, onSelectSeason, onPlayEpisode, registerCard, onFocusCard, episodesFocusable = true }: Props) {
  const focusable = useContext(PanelFocusContext);
  const { data, isPending, isError } = useSeason(tmdbId, season);
  const progress = useProgress(s => s.episodes);
  // Up from an episode goes to the season you chose, not whichever chip is nearest (or a tab).
  const chipNodes = useRef(new Map<number, View>()).current;
  // State, not just the map: the guide below must re-render once the chip exists, or it is created
  // with no destination and does nothing (Down from the tab row then went straight to an episode).
  const [selectedChip, setSelectedChip] = useState<View | null>(null);
  useEffect(() => {
    setSelectedChip(chipNodes.get(season) ?? null);
  }, [season, seasons.length, chipNodes]);

  return (
    <View testID="details-episodes">
      <TVFocusGuideView style={styles.seasonGuide} destinations={selectedChip ? [selectedChip] : []}>
      <View style={styles.seasonRow}>
        {seasons.map(s => (
          <SeasonChip
            key={s.number}
            label={seasons.length > 12 ? `${s.number}` : `Season ${s.number}`}
            selected={s.number === season}
            focusable={focusable}
            onFocus={() => {
              onFocusCard?.();
              onSelectSeason(s.number);
            }}
            testID={`season-${s.number}`}
            chipRef={node => {
              if (node) chipNodes.set(s.number, node);
              else chipNodes.delete(s.number);
            }}
          />
        ))}
      </View>
      </TVFocusGuideView>

      {isPending && <Text style={styles.note}>Loading episodes…</Text>}
      {isError && <Text style={styles.note}>Couldn't load this season.</Text>}
      {data && data.episodes.length === 0 && <Text style={styles.note}>No episodes listed yet.</Text>}
      {data && data.episodes.length > 0 && (
        <FlatList
          horizontal
          data={data.episodes}
          keyExtractor={e => String(e.number)}
          showsHorizontalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={{ width: GAP }} />}
          style={styles.list}
          renderItem={({ item: e }) => {
            const p = progress[episodeKey(tmdbId, season, e.number)];
            const fraction = p && p.durationSec > 0 && !p.watched ? Math.min(1, p.positionSec / p.durationSec) : 0;
            return (
              <EpisodeCard
                episode={e}
                fraction={fraction}
                watched={p?.watched ?? false}
                focusable={focusable && episodesFocusable}
                cardRef={node => registerCard?.(episodeCardId(season, e.number), node)}
                onFocusCard={onFocusCard}
                onPress={() => onPlayEpisode(season, e)}
              />
            );
          }}
        />
      )}
    </View>
  );
}

function SeasonChip({
  label,
  selected,
  focusable,
  onFocus,
  testID,
  chipRef,
}: {
  chipRef: React.Ref<View>;
  label: string;
  selected: boolean;
  focusable: boolean;
  onFocus: () => void;
  testID: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      ref={chipRef}
      focusable={focusable}
      testID={testID}
      accessibilityRole="button"
      aria-label={label}
      onFocus={() => {
        setFocused(true);
        onFocus(); // focusing a season selects it, like the tabs
      }}
      onBlur={() => setFocused(false)}
      onPress={onFocus}
      style={[styles.chip, selected && styles.chipSelected, focused && styles.chipFocused]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextOn, focused && styles.chipTextFocused]}>{label}</Text>
    </Pressable>
  );
}

function EpisodeCard({
  episode,
  fraction,
  watched,
  focusable,
  cardRef,
  onFocusCard,
  onPress,
}: {
  episode: Episode;
  fraction: number;
  watched: boolean;
  focusable: boolean;
  cardRef: React.Ref<View>;
  onFocusCard?: (() => void) | undefined;
  onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const playable = episode.archiveId !== null;
  const uri = backdropUrl(episode.stillPath);
  const detail = [
    episode.runtimeMinutes ? `${episode.runtimeMinutes}m` : null,
    watched ? 'Watched' : null,
    playable ? null : 'Not free',
  ]
    .filter(Boolean)
    .join('  |  ');
  return (
    <Pressable
      ref={cardRef}
      focusable={focusable}
      testID={`episode-${episode.number}`}
      accessibilityRole="button"
      aria-label={`Episode ${episode.number}, ${episode.name}`}
      onFocus={() => {
        setFocused(true);
        onFocusCard?.();
      }}
      onBlur={() => setFocused(false)}
      onPress={() => playable && onPress()}
      style={[styles.card, !playable && styles.dim]}
    >
      <View style={[styles.frame, focused && styles.frameFocused]}>
        {uri && <Image source={{ uri }} style={styles.image} resizeMode="cover" />}
        {fraction > 0 && (
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round(fraction * 100)}%` }]} />
          </View>
        )}
      </View>
      <Text style={[styles.title, focused && styles.titleFocused]} numberOfLines={1}>
        {`${episode.number}. ${episode.name}`}
      </Text>
      {detail !== '' && (
        <Text style={styles.detail} numberOfLines={1}>
          {detail}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  seasonGuide: { width: '100%' },
  seasonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: px(16), marginBottom: px(24) },
  chip: {
    paddingHorizontal: px(22),
    paddingVertical: px(8),
    borderRadius: px(30),
    borderWidth: px(3),
    borderColor: 'rgba(255,255,255,0.35)',
  },
  chipSelected: { borderColor: colors.text },
  chipFocused: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textDim, fontSize: px(24), fontWeight: '700' },
  chipTextOn: { color: colors.text },
  // On the accent background the text is dark (colors.onAccent), like the FREE badge.
  chipTextFocused: { color: colors.onAccent },
  note: { color: colors.textDim, fontSize: px(26) },
  list: { overflow: 'visible' },
  card: { width: CARD_WIDTH },
  dim: { opacity: 0.5 },
  frame: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: px(14),
    overflow: 'hidden',
    backgroundColor: '#1a1a22',
    borderWidth: px(4),
    borderColor: 'transparent',
  },
  frameFocused: { borderColor: colors.accent },
  image: { width: '100%', height: '100%' },
  track: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: px(6),
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  fill: { height: '100%', backgroundColor: colors.accent },
  title: { color: colors.textDim, fontSize: px(22), marginTop: px(8) },
  titleFocused: { color: colors.text },
  detail: { color: colors.textDim, fontSize: px(20), marginTop: px(2) },
});
