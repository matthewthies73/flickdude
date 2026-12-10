// test/availability.spec.ts
import { availabilityLine } from '../src/features/details/availability';
import type { Provider, Providers } from '../src/types/tmdb';

const p = (id: number, name: string): Provider => ({ id, name, logoPath: null });
const none: Providers = { region: 'US', link: null, stream: [], free: [], rent: [], buy: [] };

describe('availabilityLine', () => {
  it('prefers subscription services and caps the names', () => {
    expect(availabilityLine({ ...none, stream: [p(1, 'Hulu'), p(2, 'Netflix')] })).toBe('Streaming on Hulu, Netflix');
    expect(availabilityLine({ ...none, stream: [p(1, 'A'), p(2, 'B'), p(3, 'C'), p(4, 'D'), p(5, 'E')] })).toBe(
      'Streaming on A, B, C +2 more',
    );
  });
  it('falls back to free, then rent/buy, then nothing', () => {
    expect(availabilityLine({ ...none, free: [p(1, 'Tubi TV')], rent: [p(2, 'Apple TV')] })).toBe('Free on Tubi TV');
    expect(availabilityLine({ ...none, buy: [p(2, 'Apple TV')] })).toBe('Available to rent or buy');
    expect(availabilityLine(none)).toBe('Not streaming in the US right now');
  });
});
