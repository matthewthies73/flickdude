// src/features/mylist/MyListScreen.tsx
// Everything you added to My List, as a grid of posters.
import React, { useCallback, useMemo } from 'react';
import { Dimensions, FlatList, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import type { BrowseScreenProps } from '../../navigation/types';
import type { LaneItem } from '../../types/curation';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import { colors } from '../../theme/colors';
import { applyFreeFilter } from '../../lib/freeOnly';
import { useSettings } from '../../stores/settings';
import { useWatchlist } from '../../stores/watchlist';
import { pickSuggestions } from '../../lib/suggestions';
import { useHome } from '../browse/hooks/useHome';
import { cardKey } from '../browse/focusRestore';
import { POSTER_WIDTH, PosterCard } from '../browse/PosterCard';
import { CONTENT_LEFT, RAIL_WIDTH } from '../shell/metrics';

const GAP = px(24);
const FOCUS_ROOM = px(16);
// How many posters fit across the space beside the menu.
const COLUMNS = Math.max(
  1,
  Math.floor((Dimensions.get('window').width - RAIL_WIDTH - CONTENT_LEFT - SAFE_X + GAP) / (POSTER_WIDTH + GAP)),
);

type Props = { navigation: BrowseScreenProps['navigation'] };

export function MyListScreen({ navigation }: Props) {
  const list = useWatchlist(s => s.items);
  const showNonFree = useSettings(s => s.showNonFree);
  // Reuse the lane filter: wrap the list as one lane.
  const items = useMemo(
    () => applyFreeFilter([{ id: 'x', slug: 'x', title: 'x', type: 'manual', items: list }], showNonFree)[0]?.items ?? [],
    [list, showNonFree],
  );

  // Empty list: offer some titles to start with. Picked once per visit, not on every render.
  const { data: home } = useHome();
  const empty = list.length === 0;
  const suggestions = useMemo(
    () => (empty && home ? pickSuggestions(home.lanes, showNonFree, Math.random) : []),
    [empty, home, showNonFree],
  );
  const shown = empty ? suggestions : items;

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
    ({ item, index }) => (
      <View style={styles.cell}>
        <PosterCard item={item} onPress={handlePress} hasTVPreferredFocus={index === 0} />
      </View>
    ),
    [handlePress],
  );

  return (
    <View style={styles.screen} testID="mylist-screen">
      <Text style={styles.heading}>My List</Text>
      {empty && shown.length > 0 && (
        // Styled like a lane title.
        <Text style={styles.suggestTitle} testID="mylist-suggest-title">
          Your list is empty. Want to add some recommended titles?
        </Text>
      )}
      {shown.length === 0 ? (
        <Text style={styles.note} testID="mylist-empty">
          {empty
            ? 'Nothing here yet. Choose "Add to My List" on any title\'s page.'
            : "Your list only has titles that aren't free, and they're hidden in Settings."}
        </Text>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={cardKey}
          renderItem={renderItem}
          numColumns={COLUMNS}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.grid}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: SAFE_Y },
  heading: { color: colors.text, fontSize: px(48), fontWeight: '700', marginLeft: CONTENT_LEFT, marginBottom: px(16) },
  suggestTitle: { color: colors.text, fontSize: px(32), fontWeight: '700', marginLeft: CONTENT_LEFT, marginBottom: px(4) },
  note: { color: colors.textDim, fontSize: px(30), marginLeft: CONTENT_LEFT },
  grid: { paddingLeft: CONTENT_LEFT - GAP / 2, paddingRight: SAFE_X - GAP / 2, paddingVertical: FOCUS_ROOM, paddingBottom: SAFE_Y },
  // Half the gap on each side, so columns and rows are GAP apart.
  cell: { paddingHorizontal: GAP / 2, paddingVertical: GAP / 2 },
});
