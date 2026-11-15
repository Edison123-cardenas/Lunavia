/** Compare center elevation against a circular 1-degree terrain horizon. */
export function isAboveTerrain(
  elevationDeg: number,
  azimuthDeg: number,
  horizonDeg: readonly number[],
  marginDeg = 0,
): boolean {
  if (
    horizonDeg.length !== 360 ||
    !Array.from(horizonDeg).every(Number.isFinite) ||
    ![elevationDeg, azimuthDeg, marginDeg].every(Number.isFinite)
  ) {
    throw new RangeError('Expected 360 finite horizon elevations and finite angles');
  }

  const azimuth = ((azimuthDeg % 360) + 360) % 360;
  const lower = Math.floor(azimuth);
  const start = horizonDeg[lower];
  const end = horizonDeg[(lower + 1) % 360];
  const terrainElevation = start + (end - start) * (azimuth - lower);
  return elevationDeg > terrainElevation + marginDeg;
}
