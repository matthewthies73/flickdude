// src/features/browse/ContentRow.tsx
import React, { memo, useCallback } from 'react';
import { FlatList, ListRenderItem, StyleSheet, Text, View } from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import type { Lane, LaneItem } from '../../types/curation';
import { PosterCard } from './PosterCard';

// Room for the TV safe area (about 5% of 1920) and the 1.08 focus scale.
export const SIDE_PADDING = 96;
const GAP = 24;
const FOCUS_ROOM = 16;

type Props = {
  lane: Lane;
  onPressItem?: (item: LaneItem) => void;
};

// TMDB movie and TV ids can collide (movie 1399 is not tv 1399),
// so the key includes the media type.
const keyExtractor = (item: LaneItem) => `${item.mediaType}-${item.tmdbId}`;

const Separator = () => <View style={{ width: GAP }} />;

function ContentRowBase({ lane, onPressItem }: Props) {
  const renderItem = useCallback<ListRenderItem<LaneItem>>(
    ({ item }) => <PosterCard item={item} onPress={onPressItem} />,
    [onPressItem],
  );

  return (
    <View style={styles.row} testID={`lane-${lane.slug}`}>
      <Text style={styles.title}>{lane.title}</Text>

      {/*
        autoFocus: when you come back to this row with Up/Down, focus returns
        to the card you last left instead of jumping to the nearest one.
        trapFocusLeft/Right: at either end of the row, Left/Right does nothing
        instead of jumping to a card in another row.
      */}
      <TVFocusGuideView autoFocus trapFocusLeft trapFocusRight>
        <FlatList
          horizontal
          data={lane.items}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          ItemSeparatorComponent={Separator}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          initialNumToRender={8}
          windowSize={3}
        />
      </TVFocusGuideView>
    </View>
  );
}

export const ContentRow = memo(ContentRowBase);

const styles = StyleSheet.create({
  row: {
    marginBottom: 32,
  },
  title: {
    color: '#ffffff',
    fontSize: 32,
    fontWeight: '700',
    marginLeft: SIDE_PADDING,
    marginBottom: 4,
  },
  listContent: {
    paddingHorizontal: SIDE_PADDING,
    paddingVertical: FOCUS_ROOM, // keeps the scaled card from being clipped
  },
});
