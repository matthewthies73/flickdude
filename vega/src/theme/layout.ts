// src/theme/layout.ts
// All sizes in the app are written for a 1920x1080 design.
// px() converts them to the units Vega actually uses for layout
// (960x540 on Fire TV, so SCALE = 0.5).
import { Dimensions, PixelRatio } from 'react-native';

const DESIGN_WIDTH = 1920;

// Read once at startup: a TV doesn't rotate or resize.
const { width } = Dimensions.get('window');

export const SCALE = width / DESIGN_WIDTH;

export function px(designPx: number): number {
  // Round to a real physical pixel so borders and text edges stay sharp.
  return PixelRatio.roundToNearestPixel(designPx * SCALE);
}

// TV safe area (5% of 1920 / 1080), shared by every screen.
export const SAFE_X = px(96);
export const SAFE_Y = px(54);