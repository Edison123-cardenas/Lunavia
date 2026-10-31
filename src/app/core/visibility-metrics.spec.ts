import { describe, expect, it } from 'vitest';
import { EphemerisSample } from './lunar-models';
import { calculateMetrics } from './visibility-metrics';

function sample(hour: number, sunElevation: number, earthElevation: number): EphemerisSample {
  return {
    time: new Date(Date.UTC(2026, 10, 14, hour)).toISOString(),
    sunAzimuth: hour * 10,
    sunElevation,
    earthAzimuth: 180,
    earthElevation,
  };
}

describe('visibility metrics', () => {
  it('counts intervals without counting the final endpoint twice', () => {
    const result = calculateMetrics(
      [sample(0, 1, 1), sample(1, 1, -1), sample(2, -1, -1), sample(3, 1, 1)],
      { stepMinutes: 60, marginDegrees: 0 },
    );
    expect(result.durationHours).toBe(3);
    expect(result.sunVisibleHours).toBe(2);
    expect(result.earthVisibleHours).toBe(1);
    expect(result.jointVisibleHours).toBe(1);
    expect(result.maxEarthInterruptionHours).toBe(2);
  });

  it('never increases visibility when the margin rises', () => {
    const samples = [sample(0, 0.5, 3), sample(1, 1.5, 2), sample(2, 2.5, 1), sample(3, 3.5, 0)];
    const zero = calculateMetrics(samples, { stepMinutes: 60, marginDegrees: 0 });
    const two = calculateMetrics(samples, { stepMinutes: 60, marginDegrees: 2 });
    expect(two.sunVisibleHours).toBeLessThanOrEqual(zero.sunVisibleHours);
    expect(two.earthVisibleHours).toBeLessThanOrEqual(zero.earthVisibleHours);
  });
});
