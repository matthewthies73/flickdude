// src/api/curation.ts
// Fetcher for home data. No React in this file.
//
// parseHome() is forgiving on purpose: one bad poster or an unknown lane type
// should never blank the home screen. It throws only when the response as a
// whole can't be trusted (wrong shape or an unsupported schemaVersion).

import { z } from 'zod';
import { API_BASE_URL } from '../config';
import fallbackJson from '../data/homeFallback.json';
import { getJson } from './http';
import {
  HomeResponse,
  KNOWN_LANE_TYPES,
  Lane,
  LaneItem,
  LaneItemSchema,
  LaneSchema,
  ScreenName,
  Tagline,
  TaglineSchema,
} from '../types/curation';

export const SUPPORTED_SCHEMA_VERSION = 1;

// ---------------------------------------------------------------------------
// Errors and drop reports
// ---------------------------------------------------------------------------

/** The response as a whole is unusable; the caller should use cache/fallback. */
export class HomeParseError extends Error {
  constructor(
    message: string,
    readonly issues?: z.core.$ZodIssue[],
  ) {
    super(message);
    this.name = 'HomeParseError';
  }
}

/** Something parseHome() skipped, so you can log it or assert on it in tests. */
export type DroppedPart =
  | { kind: 'lane'; index: number; laneId?: string; reason: string }
  | { kind: 'item'; laneId: string; index: number; reason: string };

export type ParseHomeOptions = {
  /** Called once for every lane or item that was skipped. */
  onDrop?: (dropped: DroppedPart) => void;
};

const defaultOnDrop = (dropped: DroppedPart) => {
  if (__DEV__) {
    console.warn('[parseHome] dropped', dropped);
  }
};

// ---------------------------------------------------------------------------
// Loose schemas: check the outer layers without checking what's inside yet
// ---------------------------------------------------------------------------

// The whole response, with lanes left unchecked. schemaVersion is any number
// here so we can give a clear "unsupported version" error instead of a
// generic schema failure.
const EnvelopeSchema = z.object({
  schemaVersion: z.number().int(),
  version: z.string().min(1),
  publishedAt: z.iso.datetime(),
  lanes: z.array(z.unknown()),
  // Checked on its own below: a bad tagline must not sink the whole response.
  tagline: z.unknown().optional(),
});

// A lane, with its items left unchecked (and allowed to be empty for now;
// emptiness is decided after bad items are removed).
const LaneShellSchema = LaneSchema.extend({
  items: z.array(z.unknown()),
});

const isKnownLaneType = (type: string): boolean =>
  (KNOWN_LANE_TYPES as readonly string[]).includes(type);

const describe = (error: z.ZodError): string =>
  error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`).join('; ');

// ---------------------------------------------------------------------------
// parseHome
// ---------------------------------------------------------------------------

export function parseHome(
  input: unknown,
  { onDrop = defaultOnDrop }: ParseHomeOptions = {},
): HomeResponse {
  // 1. The envelope must be valid, or nothing below can be trusted.
  const envelope = EnvelopeSchema.safeParse(input);
  if (!envelope.success) {
    throw new HomeParseError(
      `Home response has the wrong shape: ${describe(envelope.error)}`,
      envelope.error.issues,
    );
  }

  const { schemaVersion, version, publishedAt, lanes: rawLanes, tagline: rawTagline } = envelope.data;

  if (schemaVersion !== SUPPORTED_SCHEMA_VERSION) {
    throw new HomeParseError(
      `Unsupported schemaVersion ${schemaVersion}; this app supports ${SUPPORTED_SCHEMA_VERSION}`,
    );
  }

  const lanes: Lane[] = [];

  rawLanes.forEach((rawLane, laneIndex) => {
    // 2. Each lane on its own: bad lane -> skip it, keep the rest.
    const shell = LaneShellSchema.safeParse(rawLane);
    if (!shell.success) {
      onDrop({ kind: 'lane', index: laneIndex, reason: describe(shell.error) });
      return;
    }

    const { items: rawItems, ...laneFields } = shell.data;

    if (!isKnownLaneType(laneFields.type)) {
      onDrop({
        kind: 'lane',
        index: laneIndex,
        laneId: laneFields.id,
        reason: `unknown lane type "${laneFields.type}"`,
      });
      return;
    }

    // 3. Each item on its own: bad item -> skip it, keep the rest of the lane.
    const items: LaneItem[] = [];
    rawItems.forEach((rawItem, itemIndex) => {
      const item = LaneItemSchema.safeParse(rawItem);
      if (item.success) {
        items.push(item.data);
      } else {
        onDrop({
          kind: 'item',
          laneId: laneFields.id,
          index: itemIndex,
          reason: describe(item.error),
        });
      }
    });

    // A lane with nothing left to show is dropped too.
    if (items.length === 0) {
      onDrop({
        kind: 'lane',
        index: laneIndex,
        laneId: laneFields.id,
        reason: 'no valid items',
      });
      return;
    }

    lanes.push({ ...laneFields, items });
  });

  // 4. The tagline is optional decoration: use it if valid, otherwise leave it out.
  let tagline: Tagline | undefined;
  if (rawTagline !== undefined) {
    const parsed = TaglineSchema.safeParse(rawTagline);
    if (parsed.success) {
      tagline = parsed.data;
    } else if (__DEV__) {
      console.warn('[parseHome] ignored tagline:', describe(parsed.error));
    }
  }

  return {
    schemaVersion: SUPPORTED_SCHEMA_VERSION,
    version,
    publishedAt,
    lanes,
    ...(tagline ? { tagline } : {}),
  };
}

// ---------------------------------------------------------------------------
// getScreen: the fetcher the screen hooks call
// ---------------------------------------------------------------------------

// Short, so a dead network can't hold the splash screen for long.
const SCREEN_TIMEOUT_MS = 5_000;

export type ScreenOptions = {
  /** Most lanes to ask for (the Worker clamps this to 20). */
  lanes: number;
  /** Most items per lane (the Worker clamps this to 50). */
  items: number;
};

/**
 * Fetches a screen from the Worker. For `home`, ANY failure (offline, timeout,
 * server error, unusable response) returns the bundled home instead, so the
 * app always has something to show. Other screens have no bundled copy, so
 * their errors propagate and the screen shows its own error state.
 */
export async function getScreen(
  screen: ScreenName,
  { lanes, items }: ScreenOptions,
): Promise<HomeResponse> {
  try {
    const url = `${API_BASE_URL}/v1/screens/${screen}?lanes=${lanes}&items=${items}`;
    const home = parseHome(await getJson(url, SCREEN_TIMEOUT_MS));
    // parseHome() drops what it can't use; nothing left means the response is no good.
    if (home.lanes.length === 0) {
      throw new HomeParseError('Response had no usable lanes');
    }
    return home;
  } catch (error) {
    if (screen !== 'home') throw error;
    if (__DEV__) {
      console.warn('[getScreen] using the bundled home:', error);
    }
    return parseHome(fallbackJson);
  }
}
