// src/features/details/availability.ts
// The one-line "where can I watch this" summary shown in the hero of non-free titles.
import type { Providers } from '../../types/tmdb';

const NAMES_SHOWN = 3;

// ["Hulu","Netflix","Max","Tubi"] -> "Hulu, Netflix, Max +1 more"
function nameList(names: string[]): string {
  const shown = names.slice(0, NAMES_SHOWN).join(', ');
  const extra = names.length - NAMES_SHOWN;
  return extra > 0 ? `${shown} +${extra} more` : shown;
}

export function availabilityLine(p: Providers): string {
  if (p.stream.length > 0) return `Streaming on ${nameList(p.stream.map(x => x.name))}`;
  if (p.free.length > 0) return `Free on ${nameList(p.free.map(x => x.name))}`;
  if (p.rent.length > 0 || p.buy.length > 0) return 'Available to rent or buy';
  return 'Not streaming in the US right now';
}
