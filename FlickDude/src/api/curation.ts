// src/api/curation.ts
// Fetcher for home data. No React in this file.
//
// parseHome() is forgiving on purpose: one bad poster or an unknown lane type
// should never blank the home screen. It throws only when the response as a
// whole can't be trusted (wrong shape or an unsupported schemaVersion).

import { z } from 'zod';
import fallbackJson from '../data/homeFallback.json';
import {
  HomeResponse,
  KNOWN_LANE_TYPES,
  Lane,
  LaneItem,
  LaneItemSchema,
  LaneSchema,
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

  const { schemaVersion, version, publishedAt, lanes: rawLanes } = envelope.data;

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

  return { schemaVersion: SUPPORTED_SCHEMA_VERSION, version, publishedAt, lanes };
}

// ---------------------------------------------------------------------------
// getHome: the fetcher useHome() calls
// ---------------------------------------------------------------------------

// For now this returns the bundled fallback. When the Worker is live, this is
// the only function that changes: fetch /v1/home, parseHome() the body, and on
// any error return parseHome(fallbackJson) instead.
export async function getHome(): Promise<HomeResponse> {
  return parseHome(fallbackJson);
}
