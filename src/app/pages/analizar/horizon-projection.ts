/** Shared angular scale for bodies, the ideal horizon and the selected margin. */
export const IDEAL_HORIZON_PERCENT = 49;
export const ELEVATION_SCALE_PERCENT = 6;

export function elevationTop(elevation: number, scale = ELEVATION_SCALE_PERCENT): number {
  return IDEAL_HORIZON_PERCENT - elevation * scale;
}

export function horizonPosition(
  azimuth: number,
  elevation: number,
  scale = ELEVATION_SCALE_PERCENT,
): { x: number; y: number } {
  const wrapped = ((azimuth % 360) + 360) % 360;
  return { x: azimuthHorizontal(wrapped), y: elevationTop(elevation, scale) };
}

function azimuthHorizontal(azimuth: number): number {
  return 6 + (azimuth / 360) * 88;
}

/** Render the interpolated profile on the same axes as the bodies, closing at north. */
export function terrainOverlay(horizon: readonly number[], margin: number) {
  const topAngle = Math.max(1, Math.max(...horizon) + margin);
  const bottomAngle = Math.max(1, -Math.min(...horizon));
  const scale = Math.min(ELEVATION_SCALE_PERCENT, 39 / topAngle, 38 / bottomAngle);
  const periodic = [...horizon, horizon[0]];
  const points = (offset: number) => periodic.map((angle, azimuth) => {
    const x = azimuthHorizontal(azimuth).toFixed(3);
    const y = elevationTop(angle + offset, scale).toFixed(3);
    return x + ',' + y;
  });
  const terrainPoints = points(0);
  const limitPoints = points(margin);
  return {
    scale,
    terrain: terrainPoints.join(' '),
    limit: limitPoints.join(' '),
    band: limitPoints.concat(terrainPoints.reverse()).join(' '),
  };
}
