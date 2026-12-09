// src/theme/fonts.ts
// Font families used by name. To use a bundled font file, add it to the app and
// put its family name here; nothing else needs to change.
//
// Unknown family names fall back to the system font, so a wrong name is not a
// crash, just no visible change. Check how these render on the device.
export const fonts = {
  // The quote in the top banner uses the default font (italic, set at the call site).
  // "Larry" under the quote: deliberately a different family.
  attribution: 'serif',
} as const;
