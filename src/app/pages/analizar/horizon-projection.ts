/** Shared angular scale for bodies, the ideal horizon and the selected margin. */
export const IDEAL_HORIZON_PERCENT = 49;
export const ELEVATION_SCALE_PERCENT = 6;

export function elevationTop(elevation: number): number {
  return IDEAL_HORIZON_PERCENT - elevation * ELEVATION_SCALE_PERCENT;
}

export function horizonPosition(azimuth: number, elevation: number): { x: number; y: number } {
  const wrapped = ((azimuth % 360) + 360) % 360;
  return { x: 6 + (wrapped / 360) * 88, y: elevationTop(elevation) };
}
