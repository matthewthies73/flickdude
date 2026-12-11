// src/features/search/SearchScreen.tsx
// Type on the on-screen keyboard (left); matching titles appear as a grid of posters
// (right). "Ask Flick Dude" sends the text to the agent instead: plain-language questions
// like "free films John Carpenter directed" come back as a short answer plus cards.
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Dimensions, FlatList, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { BrowseScreenProps } from '../../navigation/types';
import type { LaneItem } from '../../types/curation';
import { KeyboardTextBox } from '../../components/KeyboardTextBox';
import { OnScreenKeyboard, KEYBOARD_WIDTH } from '../../components/OnScreenKeyboard';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import { colors } from '../../theme/colors';
import { askAgent, searchTitles } from '../../api/search';
import { keys } from '../../lib/queryKeys';
import { applyFreeFilter } from '../../lib/freeOnly';
import { useDebounced } from '../../hooks/useDebounced';
import { useSettings } from '../../stores/settings';
import { cardKey } from '../browse/focusRestore';
import { POSTER_WIDTH, PosterCard } from '../browse/PosterCard';
import { CONTENT_LEFT, RAIL_WIDTH } from '../shell/metrics';

const MIN_CHARS = 2;
const MAX_CHARS = 80;
const TYPING_PAUSE_MS = 400;
const GAP = px(24);
const PANEL_GAP = px(48);
const FOCUS_ROOM = px(16);
const COLUMNS = Math.max(
  1,
  Math.floor(
    (Dimensions.get('window').width - RAIL_WIDTH - CONTENT_LEFT - KEYBOARD_WIDTH - PANEL_GAP - SAFE_X + GAP) /
      (POSTER_WIDTH + GAP),
  ),
);

type Props = { navigation: BrowseScreenProps['navigation'] };

export function SearchScreen({ navigation }: Props) {
  const [text, setText] = useState('');
  // Set when "Ask Flick Dude" is pressed; typing again goes back to plain search.
  const [asked, setAsked] = useState<string | null>(null);
  const showNonFree = useSettings(s => s.showNonFree);

  const typed = text.trim();
  const debounced = useDebounced(typed, TYPING_PAUSE_MS);
  const plainOn = asked === null && debounced.length >= MIN_CHARS;

  const plain = useQuery({
    queryKey: keys.search(debounced),
    queryFn: () => searchTitles(debounced),
    enabled: plainOn,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  const ask = useQuery({
    queryKey: keys.ask(asked ?? ''),
    queryFn: () => askAgent(asked ?? ''),
    enabled: asked !== null,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });

  const active = asked !== null ? ask : plain;
  const rawResults = active.data?.results;
  const results = useMemo(
    () => (rawResults ? (applyFreeFilter([{ id: 'r', slug: 'r', title: 'r', type: 'manual', items: rawResults }], showNonFree)[0]?.items ?? []) : []),
    [rawResults, showNonFree],
  );
  // Waiting on the debounce also counts as "searching", so the grid doesn't flash "no results".
  const waiting = asked === null && typed.length >= MIN_CHARS && typed !== debounced;
  const loading = waiting || active.isFetching;

  const type = useCallback((fn: (s: string) => string) => {
    setAsked(null);
    setText(prev => fn(prev).slice(0, MAX_CHARS));
  }, []);

  const handlePress = useCallback(
    (item: LaneItem) =>
      navigation.navigate('Details', {
        tmdbId: item.tmdbId,
        mediaType: item.mediaType,
        title: item.title,
        playback: item.playback,
      }),
    [navigation],
  );
  const renderItem = useCallback<ListRenderItem<LaneItem>>(
    ({ item }) => (
      <View style={styles.cell}>
        <PosterCard item={item} onPress={handlePress} />
      </View>
    ),
    [handlePress],
  );

  let message: string | null = null;
  if (asked === null && typed.length < MIN_CHARS) message = 'Type a title, an actor or a director.';
  else if (loading && results.length === 0) message = asked !== null ? 'Asking Flick Dude…' : 'Searching…';
  else if (active.isError) {
    // Say why, not just that it failed (the Worker's own message when it sent one).
    const why = active.error instanceof Error ? active.error.message : 'Unknown error';
    console.warn(`[search] ${asked !== null ? 'ask' : 'search'} failed: ${why}`);
    message = `${asked !== null ? "Flick Dude couldn't answer that" : "Couldn't search"} right now. (${why})`;
  }
  else if (results.length === 0 && (asked !== null || debounced === typed)) {
    message = showNonFree ? `No results for "${asked ?? typed}".` : `No free results for "${asked ?? typed}". Turn on non-free titles in Settings to see more.`;
  }

  return (
    <View style={styles.screen} testID="search-screen">
      <View style={styles.left}>
        <KeyboardTextBox value={text} placeholder="Search" testID="search-text" />
        <OnScreenKeyboard
          preferFocus
          onChar={c => type(s => s + c)}
          onSpace={() => type(s => (s.endsWith(' ') || s === '' ? s : s + ' '))}
          onBackspace={() => type(s => s.slice(0, -1))}
          onClear={() => type(() => '')}
          extra={typed.length >= 3 ? { label: 'ASK FLICK DUDE', onPress: () => setAsked(typed) } : undefined}
        />
      </View>

      <View style={styles.right}>
        {asked !== null && ask.data?.answer ? (
          <Text style={styles.answer} testID="search-answer">{ask.data.answer}</Text>
        ) : null}
        {loading && results.length > 0 && <ActivityIndicator color={colors.text} style={styles.spinner} />}
        {message !== null && (
          <Text style={styles.message} testID="search-message">{message}</Text>
        )}
        {results.length > 0 && (
          <FlatList
            data={results}
            keyExtractor={cardKey}
            renderItem={renderItem}
            numColumns={COLUMNS}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.grid}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, flexDirection: 'row', paddingTop: SAFE_Y, paddingLeft: CONTENT_LEFT },
  left: { width: KEYBOARD_WIDTH, marginRight: PANEL_GAP },
  right: { flex: 1, paddingRight: SAFE_X - GAP / 2 },
  answer: { color: colors.text, fontSize: px(28), marginBottom: px(12), marginRight: GAP, maxHeight: px(150) },
  message: { color: colors.textDim, fontSize: px(30), marginTop: px(12) },
  spinner: { alignSelf: 'flex-start', marginBottom: px(8) },
  grid: { paddingVertical: FOCUS_ROOM, paddingBottom: SAFE_Y },
  cell: { paddingHorizontal: GAP / 2, paddingVertical: GAP / 2 },
});
