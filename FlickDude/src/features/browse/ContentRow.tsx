// src/features/browse/ContentRow.tsx
import React, { memo, RefObject, useCallback } from 'react';
import { FlatList, ListRenderItem, StyleSheet, Text, View } from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import type { Lane, LaneItem } from '../../types/curation';
import { PosterCard } from './PosterCard';
import { px, SAFE_X } from '../../theme/layout';

// Room for the TV safe area (about 5% of 1920) and the 1.08 focus scale.

const GAP = px(24);
const FOCUS_ROOM = px(16);

type Props = {
  lane: Lane;
  /** Position of this lane in the list. Passed back with every focus event. */
  index: number;
  onPressItem?: (item: LaneItem) => void;
  onFocusItem?: (ref: RefObject<View | null>, laneIndex: number) => void;
  /**
   * Asked each time a card is built: should the first card of the first lane grab focus?
   * A function, not a boolean, because cards are rebuilt after coming back from another
   * screen and must see the answer as of NOW (a boolean would be stale).
   */
  preferInitialFocus?: (() => boolean) | undefined;
};

// TMDB movie and TV ids can collide (movie 1399 is not tv 1399),
// so the key includes the media type.
const keyExtractor = (item: LaneItem) => `${item.mediaType}-${item.tmdbId}`;

const Separator = () => <View style={{ width: GAP }} />;

function ContentRowBase({ lane, index, onPressItem, onFocusItem, preferInitialFocus }: Props) {
  // Cards only know their own ref; add which lane they're in before reporting up.
  const handleFocusItem = useCallback(
    (ref: RefObject<View | null>) => onFocusItem?.(ref, index),
    [onFocusItem, index],
  );

  const renderItem = useCallback<ListRenderItem<LaneItem>>(
    ({ item, index: cardIndex }) => (
      <PosterCard
        item={item}
        onPress={onPressItem}
        onFocusItem={handleFocusItem}
        // The first card of the first lane takes focus when Browse opens.
        hasTVPreferredFocus={index === 0 && cardIndex === 0 && (preferInitialFocus?.() ?? false)}
      />
    ),
    [onPressItem, handleFocusItem, index, preferInitialFocus],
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
    marginBottom: px(32),
  },
  title: {
    color: '#ffffff',
    fontSize: px(32),
    fontWeight: '700',
    marginLeft: SAFE_X,
    marginBottom: px(4),
  },
  listContent: {
    paddingHorizontal: SAFE_X,
    paddingVertical: FOCUS_ROOM, // keeps the scaled card from being clipped
  },
});
