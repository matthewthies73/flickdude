// worker/test/archive.spec.ts
import { describe, expect, it } from 'vitest';
import { ARCHIVE_ID, pickStream } from '../src/archive';

// Shaped like the real item "Night.Of.The.Living.Dead_1080p" (trimmed).
const nightOfTheLivingDead = {
  d1: 'dn801208.us.archive.org',
  dir: '/0/items/Night.Of.The.Living.Dead_1080p',
  metadata: { title: 'Night of the Living Dead' },
  files: [
    { name: 'NightOfTheLivingDead_1080p.mkv', format: 'h.264 MPEG4', source: 'original', size: '11523767255', height: '1080' },
    { name: 'NightOfTheLivingDead_1080p.ogv', format: 'Ogg Video', source: 'derivative', size: '487835300', height: '304' },
    { name: 'NightOfTheLivingDead_1080p_512kb.mp4', format: '512Kb MPEG4', source: 'derivative', size: '406935466', height: '240' },
    { name: 'NightOfTheLivingDead_720p.mp4', format: 'h.264', source: 'derivative', size: '597796730', height: '480' },
    { name: 'NightOfTheLivingDead_1080p.mp4', format: 'h.264', source: 'derivative', size: '597585042', height: '480' },
    { name: 'NightOfTheLivingDead_PS3.mp4', format: 'h.264 MPEG4', source: 'original', size: '1862510336', height: '1080' },
  ],
};

describe('pickStream', () => {
  it('prefers the H.264 derivative, then smaller size on a tie', () => {
    const s = pickStream('Night.Of.The.Living.Dead_1080p', nightOfTheLivingDead)!;
    expect(s.url).toBe('https://archive.org/download/Night.Of.The.Living.Dead_1080p/NightOfTheLivingDead_1080p.mp4');
    expect(s.format).toBe('h.264');
    expect(s.height).toBe(480);
    expect(s.title).toBe('Night of the Living Dead');
    expect(s.fallbackUrl).toBe(
      'https://dn801208.us.archive.org/0/items/Night.Of.The.Living.Dead_1080p/NightOfTheLivingDead_1080p.mp4',
    );
  });

  it('accepts "h.264 IA" and falls back to the original MP4 when that is all there is', () => {
    const ia = pickStream('a', { files: [{ name: '341.ia.mp4', format: 'h.264 IA', source: 'derivative', size: '8', height: '360' }] });
    expect(ia?.format).toBe('h.264 IA');
    const orig = pickStream('a', { files: [{ name: '341.mp4', format: 'MPEG4', source: 'original', size: '8', height: '360' }] });
    expect(orig?.url).toContain('/341.mp4');
  });

  it('prefers the taller picture within a tier', () => {
    const s = pickStream('a', {
      files: [
        { name: 'low.mp4', format: 'h.264', source: 'derivative', size: '1', height: '240' },
        { name: 'high.mp4', format: 'h.264', source: 'derivative', size: '9', height: '720' },
      ],
    });
    expect(s?.url).toContain('/high.mp4');
  });

  it('skips huge originals, non-MP4 files, and returns null when nothing plays', () => {
    expect(pickStream('a', { files: [{ name: 'x.mp4', format: 'MPEG4', source: 'original', size: '5000000000' }] })).toBeNull();
    expect(pickStream('a', { files: [{ name: 'x.ogv', format: 'Ogg Video', source: 'derivative' }] })).toBeNull();
    expect(pickStream('a', {})).toBeNull();
    expect(pickStream('a', null)).toBeNull();
  });

  it('encodes file names with spaces and symbols; drops a bogus server', () => {
    const s = pickStream('a', {
      d1: 'evil.com/x',
      dir: '/0/items/a',
      files: [{ name: 'My Film #1.mp4', format: 'h.264', source: 'derivative', size: '1' }],
    })!;
    expect(s.url).toBe('https://archive.org/download/a/My%20Film%20%231.mp4');
    expect(s.fallbackUrl).toBeNull();
  });
});

describe('ARCHIVE_ID', () => {
  it('accepts real ids and rejects path tricks', () => {
    expect(ARCHIVE_ID.test('Night.Of.The.Living.Dead_1080p')).toBe(true);
    expect(ARCHIVE_ID.test('turner_video_341')).toBe(true);
    expect(ARCHIVE_ID.test('../etc')).toBe(false);
    expect(ARCHIVE_ID.test('a/b')).toBe(false);
    expect(ARCHIVE_ID.test('')).toBe(false);
  });
});
