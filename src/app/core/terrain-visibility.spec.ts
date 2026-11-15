import { describe, expect, it } from 'vitest';
import { isAboveTerrain } from '../../../terrain/visibility';

describe('LOLA horizon comparison', () => {
  it('interpolates the profile across 359° and 0° and includes the angular margin', () => {
    const horizon = Array<number>(360).fill(0);
    horizon[0] = 4;
    horizon[359] = 2;

    expect(isAboveTerrain(4, 359.5, horizon, 1)).toBe(false);
    expect(isAboveTerrain(4.01, 359.5, horizon, 1)).toBe(true);
  });

  it('rejects incomplete profiles', () => {
    expect(() => isAboveTerrain(5, 0, [0])).toThrow(RangeError);
  });
});
