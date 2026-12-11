// src/features/browse/ContentRow.tsx
// One lane: its title and a horizontal Carousel of cards. Browse puts these in a vertical
// Carousel, so each row has an explicit height from its layout (laneLayouts.ts).
import React, { memo, RefObject, useCallback, useEffect, useMemo, useRef } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import { diffKeys } from './carouselDiff';
import { Carousel, type CarouselDataChange, type CarouselRef, type CarouselRenderInfo } from '@amazon-devices/vega-carousel';
import type { Lane, LaneItem } from '../../types/curation';
import { PosterCard } from './PosterCard';
import { cardKey } from './focusRestore';
import { FOCUS_ROOM, layoutFor, TITLE_BLOCK } from './laneLayouts';
import { px, SAFE_X } from '../../theme/layout';
import { CONTENT_LEFT } from '../shell/metrics';

const WINDOW_WIDTH = Dimensions.get('window').width;
// Cards kept behind the selected one (the Carousel's default is 2).
const CARDS_BEHIND = 2;
// An empty, unfocusable item after the last card: room for its focus border and zoom, so the last
// card is not cut off by the lane's edge. (No margin at the start.)
const END_SPACER_WIDTH = px(32);
const SPACER_KEY = 'end-spacer';
const SPACER = { spacer: true } as const;
type RowItem = LaneItem | typeof SPACER;
const isSpacer = (item: RowItem): item is typeof SPACER => 'spacer' in item;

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
};

function ContentRowBase({ lane, index, topSpace = 0, onPressItem, onFocusItem, preferInitialFocus, registerLane, registerCard }: Props) {
  const layout = layoutFor(lane);
  // The Carousel only draws this many cards at a time. It must cover the cards behind the selected
  // one PLUS a full screen ahead of it, or the right side of the lane goes empty (the default of 8 did).
  const laneWidth = WINDOW_WIDTH - CONTENT_LEFT - SAFE_X / 2;
  const renderedCount = Math.ceil(laneWidth / (layout.cardWidth + layout.gap)) + CARDS_BEHIND + 3;

  // The Carousel asks for items through an adapter instead of taking an array.
  const dataAdapter = useMemo(
    () => ({
      getItem: (i: number): RowItem | undefined => (i === lane.items.length ? SPACER : lane.items[i]),
      getItemCount: () => lane.items.length + 1,
      // TMDB movie and TV ids can collide, so the key includes the media type.
      getItemKey: (info: CarouselRenderInfo<RowItem>) =>
        info.item ? (isSpacer(info.item) ? SPACER_KEY : cardKey(info.item)) : undefined,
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
  // Our own handle too: when this lane's items change the Carousel has to be told.
  const carouselRef = useRef<CarouselRef<string> | null>(null);
  const handleLaneRef = useCallback(
    (ref: CarouselRef<string> | null) => {
      carouselRef.current = ref;
      registerLane?.(lane.id, ref);
    },
    [registerLane, lane.id],
  );
  // The vertical Carousel recycles this row for other lanes as you scroll. The inner Carousel is
  // keyed by lane (below), so a recycled row starts fresh with the new lane's cards; changes are
  // only reported for the SAME lane (e.g. a title added to My List).
  const shown = useRef<{ laneId: string; keys: string[] } | null>(null);
  useEffect(() => {
    const keys = lane.items.map(cardKey);
    const prevShown = shown.current;
    shown.current = { laneId: lane.id, keys };
    if (!prevShown || prevShown.laneId !== lane.id) return;
    const prev = prevShown.keys;
    const changes = diffKeys(prev, keys);
    if (changes.length > 0) carouselRef.current?.notifyDataChange(changes as CarouselDataChange[]);
  }, [lane.id, lane.items]);

  const renderItem = useCallback(
    ({ item }: CarouselRenderInfo<RowItem>) =>
      isSpacer(item) ? (
        <View focusable={false} style={{ width: END_SPACER_WIDTH, height: layout.cardHeight }} />
      ) : (
      <PosterCard
        item={item}
        onPress={onPressItem}
        onFocusItem={handleFocusItem}
        registerCard={handleRegisterCard}
        showProgress={lane.slug === 'continue-watching'}
        width={layout.cardWidth}
        height={layout.cardHeight}
      />
    ),
    [onPressItem, handleFocusItem, handleRegisterCard, layout.cardWidth, layout.cardHeight, lane.slug],
  );

  return (
    <View style={[styles.row, { height: layout.height + topSpace, paddingTop: topSpace }]} testID={`lane-${lane.slug}`}>
      <Text style={styles.title}>{lane.title}</Text>
      {/* Right is trapped: Right on the last card stays on it, instead of focus escaping and getting lost.
          (Left is not: from the first card it goes to the side menu.) */}
      <TVFocusGuideView trapFocusRight>
      <Carousel<RowItem>
        key={lane.id}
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
