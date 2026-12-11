// src/navigation/types.ts
import type {
  StackNavigationProp,
  StackScreenProps,
} from '@amazon-devices/react-navigation__stack';
import type { LaneItem } from '../types/curation';
import type { EpisodeRef } from '../stores/rules';

// What Details needs from the poster that opened it. Pick keeps these fields
// tied to the Zod schema: rename one there and this breaks at compile time.
export type DetailsParams = Pick<LaneItem, 'tmdbId' | 'mediaType' | 'title' | 'playback'>;

// What the player needs: the title for the loading screen, which Archive item to stream,
// and what to save the playback position under.
export type PlayerParams = {
  title: string;
  archiveId: string;
  /** The title as a poster card: saved with the playback position for "Continue Watching". */
  item: LaneItem;
  /** Seconds to start from (Resume). Missing or 0 means from the beginning. */
  startAt?: number | undefined;
  /** TV: which episode this is (saved with the position, and shown with the title). */
  episode?: EpisodeRef | undefined;
};

// One entry per screen: the screen name and its params.
// `undefined` means the screen takes no params.
// (A `type`, not an `interface`: React Navigation's generics need a type alias.)
export type RootStackParamList = {
  Browse: undefined;
  Details: DetailsParams;
  Player: PlayerParams;
};

// Props for each screen component: { navigation, route }.
export type BrowseScreenProps = StackScreenProps<RootStackParamList, 'Browse'>;
export type DetailsScreenProps = StackScreenProps<RootStackParamList, 'Details'>;
export type PlayerScreenProps = StackScreenProps<RootStackParamList, 'Player'>;

// For useNavigation() in components that aren't screens (e.g. a row deep in the tree).
export type RootNavigation = StackNavigationProp<RootStackParamList>;