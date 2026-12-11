// src/features/browse/ContentRow.tsx
// One lane: its title and a horizontal Carousel of cards. Browse puts these in a vertical
// Carousel, so each row has an explicit height from its layout (laneLayouts.ts).
import React, { memo, RefObject, useCallback, useMemo } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import { Carousel, type CarouselRef, type CarouselRenderInfo } from '@amazon-devices/vega-carousel';
import type { Lane, LaneItem } from '../../types/curation';
import { PosterCard } from './PosterCard';
import { cardKey } from './focusRestore';
import { FOCUS_ROOM, layoutFor, TITLE_BLOCK } from './laneLayouts';
import { px, SAFE_X } from '../../theme/layout';
import { CONTENT_LEFT } from '../shell/metrics';

const WINDOW_WIDTH = Dimensions.get('window').width;
// Cards kept behind the selected one (the Carousel's default is 2).
const CARDS_BEHIND = 2;
// Extra room on the right of the LAST card (inside its own item): space for its focus border and zoom, so it
// is not cut off by the lane's edge. (No margin at the start.) This is padding, not a separate empty item:
// an extra item is selectable, and moving Right onto it lost focus.
const END_PADDING = px(32);

type Props = {
  lane: Lane;
  /** Position of this lane in the list. */
  index: number;
  /** Extra space above the lane (the first lane clears the logo). */
  topSpace?: number | undefined;
  onPressItem?: (item: LaneItem) => void;
  /** A card took focus: lets Browse warm up its Details page. */
  onFocusItem?: (item: LaneItem, laneIndex: number, itemIndex: number) => void;
  /** Browse keeps each lane's Carousel (to scroll it) and each mounted card (to focus it). */
  registerLane?: ((laneId: string, ref: CarouselRef<string> | null) => void) | undefined;
  registerCard?: ((laneId: string, item: LaneItem, node: View | null) => void) | undefined;
  /**
   * Asked when the row is built: should this row take focus? Only the first lane does, and
   * only the first time Browse opens (a function so the answer is as of NOW).
   */
  preferInitialFocus?: (() => boolean) | undefined;
  /** Card to start this lane on. Browse sets it when the list is rebuilt, so the lane you were on is not reset to its first card. */
  startIndex?: number | undefined;
};

function ContentRowBase({ lane, index, topSpace = 0, onPressItem, onFocusItem, preferInitialFocus, registerLane, registerCard, startIndex }: Props) {
  const layout = layoutFor(lane);
  // The Carousel only draws this many cards at a time. It must cover the cards behind the selected
  // one PLUS a full screen ahead of it, or the right side of the lane goes empty (the default of 8 did).
  const laneWidth = WINDOW_WIDTH - CONTENT_LEFT - SAFE_X / 2;
  const renderedCount = Math.ceil(laneWidth / (layout.cardWidth + layout.gap)) + CARDS_BEHIND + 3;

  // The Carousel asks for items through an adapter instead of taking an array.
  const dataAdapter = useMemo(
    () => ({
      getItem: (i: number) => lane.items[i],
      getItemCount: () => lane.items.length,
      // TMDB movie and TV ids can collide, so the key includes the media type.
      getItemKey: (info: CarouselRenderInfo<LaneItem>) => (info.item ? cardKey(info.item) : undefined),
      notifyDataError: () => false, // no retry: a bad item is just skipped
    }),
    [lane.items],
  );

  const handleFocusItem = useCallback(
    (_ref: RefObject<View | null>, item: LaneItem) =>
      onFocusItem?.(item, index, lane.items.findIndex(i => cardKey(i) === cardKey(item))),
    [onFocusItem, index, lane.items],
  );
  const handleRegisterCard = useCallback(
    (item: LaneItem, node: View | null) => registerCard?.(lane.id, item, node),
    [registerCard, lane.id],
  );
  const handleLaneRef = useCallback(
    (ref: CarouselRef<string> | null) => {
      registerLane?.(lane.id, ref);
    },
    [registerLane, lane.id],
  );
  // The vertical Carousel recycles this row for other lanes as you scroll; the inner Carousel is keyed by
  // lane (below), so a recycled row starts fresh with the new lane's cards.

  const renderItem = useCallback(
    ({ item, index }: CarouselRenderInfo<LaneItem>) => (
      <View style={index === lane.items.length - 1 ? { paddingRight: END_PADDING } : undefined}>
      <PosterCard
        item={item}
        onPress={onPressItem}
        onFocusItem={handleFocusItem}
        registerCard={handleRegisterCard}
        showProgress={lane.slug === 'continue-watching'}
        width={layout.cardWidth}
        height={layout.cardHeight}
      />
      </View>
    ),
    [onPressItem, handleFocusItem, handleRegisterCard, layout.cardWidth, layout.cardHeight, lane.slug, lane.items.length],
  );

  return (
    <View style={[styles.row, { height: layout.height + topSpace, paddingTop: topSpace }]} testID={`lane-${lane.slug}`}>
      <Text style={styles.title}>{lane.title}</Text>
      {/* Right is trapped: Right on the last card stays on it, instead of focus escaping and getting lost.
          (Left is not: from the first card it goes to the side menu.) */}
      <TVFocusGuideView trapFocusRight>
      <Carousel<LaneItem>
        key={lane.id}
        initialStartIndex={startIndex ?? 0}
        ref={handleLaneRef}
        // uniqueId: nested in Browse's vertical Carousel, so rows are recycled by lane.
        uniqueId={`lane-${lane.id}`}
        orientation="horizontal"
        dataAdapter={dataAdapter}
        renderItem={renderItem}
        hasPreferredFocus={index === 0 && (preferInitialFocus?.() ?? false)}
        // The selected card stays at the left edge and the lane scrolls under it. ('natural' left
        // the selection floating to the screen edge without scrolling.)
        renderedItemsCount={renderedCount}
        numOffsetItems={CARDS_BEHIND}
        selectionStrategy="pinned"
        pinnedSelectedItemOffset="0%"
        // No Carousel zoom: the cards draw their own focus. (Pressing used to shrink the card to 0.8.)
        itemStyle={{ itemPadding: layout.gap, pressedItemScaleFactor: 1, selectedItemScaleFactor: 1 }}
        containerStyle={{
          marginLeft: CONTENT_LEFT,
          width: laneWidth,
          height: layout.cardHeight + 2 * FOCUS_ROOM,
        }}
        testID={`carousel-${lane.slug}`}
      />
      </TVFocusGuideView>
    </View>
  );
}

export const ContentRow = memo(ContentRowBase);

const styles = StyleSheet.create({
  row: {
    // The height is set per layout, above.
  },
  title: {
    color: '#ffffff',
    fontSize: px(32),
    fontWeight: '700',
    marginLeft: CONTENT_LEFT,
    height: TITLE_BLOCK,
  },
});
