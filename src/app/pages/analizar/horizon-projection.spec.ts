import { describe, expect, it } from 'vitest';
import { LunarDataService } from '../../core/lunar-data.service';
import { LUNAR_SITES } from '../../core/lunar-sites';
import { elevationTop, horizonPosition, IDEAL_HORIZON_PERCENT, terrainOverlay } from './horizon-projection';

describe('lunar horizon projection', () => {
  it('puts each body on the selected guide exactly when its elevation equals the margin', () => {
    for (const margin of [0, 0.5, 1, 2, 5]) {
      expect(horizonPosition(100, margin).y).toBe(elevationTop(margin));
      expect(horizonPosition(100, margin + 0.01).y).toBeLessThan(elevationTop(margin));
      expect(horizonPosition(100, margin - 0.01).y).toBeGreaterThan(elevationTop(margin));
    }
    expect(elevationTop(0)).toBe(IDEAL_HORIZON_PERCENT);
  });

  it('aligns the full azimuth panorama with the cardinal points and wraps at north', () => {
    expect([0, 90, 180, 270].map((azimuth) => horizonPosition(azimuth, 0).x)).toEqual([6, 28, 50, 72]);
    expect(horizonPosition(-90, 0)).toEqual(horizonPosition(270, 0));
    expect(horizonPosition(360, 0)).toEqual(horizonPosition(0, 0));
  });

  it('draws the relief and its margin at the same angles used for the bodies', () => {
    const horizon = Array<number>(360).fill(-1);
    horizon[0] = 3;
    horizon[90] = 4;
    const overlay = terrainOverlay(horizon, 2);
    const points = overlay.terrain.split(' ');
    const limit = overlay.limit.split(' ');
    expect(points).toHaveLength(361);
    expect(points[0].split(',')[1]).toBe(points[360].split(',')[1]);
    expect(Number(limit[90].split(',')[1])).toBeCloseTo(horizonPosition(90, 6, overlay.scale).y, 3);
    expect(overlay.band.split(' ')).toHaveLength(722);
  });

  it('keeps both supported sites inside the viewport across a full year of the local model', () => {
    const data = new LunarDataService();
    for (const site of LUNAR_SITES) {
      const samples = data.generate(site, {
        siteId: site.id, start: '2026-01-01', end: '2027-01-01', stepMinutes: 360, marginDegrees: 0,
      });
      for (const sample of samples) {
        for (const elevation of [sample.sunElevation, sample.earthElevation]) {
          expect(elevationTop(elevation)).toBeGreaterThan(12);
          expect(elevationTop(elevation)).toBeLessThan(82);
        }
      }
    }
  });
});
