// worker/src/archive.ts
// Turns an Internet Archive item's file list into one playable stream for the app.
// Archive items hold many versions of the same film (H.264 MP4s, Ogg, MPEG-2,
// multi-GB MKV originals). The TV can play H.264 MP4, so that's what we pick.

export type ArchiveStream = {
  id: string;
  title: string | null;
  /** archive.org/download/... (redirects to the file's current server) */
  url: string;
  /** Straight to the storage server. The app tries it if `url` fails. */
  fallbackUrl: string | null;
  format: string;
  height: number | null;
  sizeBytes: number | null;
};

// Archive identifiers are letters, digits, ".", "_" and "-".
export const ARCHIVE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

const MP4_NAME = /\.(mp4|m4v)$/i;
// Originals above this are not worth streaming to a ~1 GB device.
const MAX_ORIGINAL_BYTES = 2_000_000_000;

type RawFile = { name?: unknown; format?: unknown; source?: unknown; size?: unknown; height?: unknown };

type Candidate = { name: string; format: string; height: number | null; size: number | null; tier: number };

const toNumber = (v: unknown): number | null => {
  const n = typeof v === 'string' || typeof v === 'number' ? Number(v) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
};

// Lower tier = better.
//   1: Archive's own H.264 derivative ("h.264", "h.264 IA", "h.264 HD")
//   2: the small "512Kb MPEG4" derivative
//   3: an original MP4 of sane size
function tierOf(format: string, source: string, size: number | null): number | null {
  if (source === 'derivative' && /^h\.264(\s+(ia|hd))?$/i.test(format)) return 1;
  if (source === 'derivative' && /^512kb mpeg4$/i.test(format)) return 2;
  if (source === 'original' && /mpeg4|h\.264/i.test(format) && (size === null || size <= MAX_ORIGINAL_BYTES)) return 3;
  return null;
}

export function pickStream(id: string, raw: any): ArchiveStream | null {
  const files: RawFile[] = Array.isArray(raw?.files) ? raw.files : [];

  const candidates: Candidate[] = [];
  for (const f of files) {
    if (typeof f?.name !== 'string' || !MP4_NAME.test(f.name)) continue;
    const format = typeof f.format === 'string' ? f.format : '';
    const source = typeof f.source === 'string' ? f.source : '';
    const size = toNumber(f.size);
    const tier = tierOf(format, source, size);
    if (tier === null) continue;
    candidates.push({ name: f.name, format, height: toNumber(f.height), size, tier });
  }
  if (candidates.length === 0) return null;

  // Best tier, then tallest picture, then smallest file, then name (so it's stable).
  candidates.sort(
    (a, b) =>
      a.tier - b.tier ||
      (b.height ?? 0) - (a.height ?? 0) ||
      (a.size ?? Infinity) - (b.size ?? Infinity) ||
      a.name.localeCompare(b.name),
  );
  const best = candidates[0]!;

  const path = best.name.split('/').map(encodeURIComponent).join('/');
  const server = typeof raw?.d1 === 'string' && /^[a-z0-9.-]+$/i.test(raw.d1) ? raw.d1 : null;
  const dir = typeof raw?.dir === 'string' && raw.dir.startsWith('/') ? raw.dir : null;

  return {
    id,
    title: typeof raw?.metadata?.title === 'string' ? raw.metadata.title : null,
    url: `https://archive.org/download/${encodeURIComponent(id)}/${path}`,
    fallbackUrl: server && dir ? `https://${server}${dir.split('/').map(encodeURIComponent).join('/')}/${path}` : null,
    format: best.format,
    height: best.height,
    sizeBytes: best.size,
  };
}
