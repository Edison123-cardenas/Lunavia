import { describe, expect, it } from 'vitest';
import { periodProgress } from './period-progress';

describe('analysis player day counter', () => {
  const start = '2026-11-14T00:00:00Z';
  const end = '2026-12-14T00:00:00Z';

  it('counts calendar-sized UTC intervals and keeps the endpoint on the final day', () => {
    expect(periodProgress(start, end, start)).toEqual({ day: 1, totalDays: 30 });
    expect(periodProgress(start, end, '2026-11-14T23:00:00Z')).toEqual({ day: 1, totalDays: 30 });
    expect(periodProgress(start, end, '2026-11-15T00:00:00Z')).toEqual({ day: 2, totalDays: 30 });
    expect(periodProgress(start, end, '2026-12-04T19:00:00Z')).toEqual({ day: 21, totalDays: 30 });
    expect(periodProgress(start, end, end)).toEqual({ day: 30, totalDays: 30 });
  });

  it('adapts to other durations and clamps the current instant to the analysed interval', () => {
    const shortEnd = '2026-11-14T12:00:00Z';
    expect(periodProgress(start, shortEnd, shortEnd)).toEqual({ day: 1, totalDays: 1 });
    expect(periodProgress(start, '2026-11-21T00:00:00Z', '2026-11-17T12:00:00Z')).toEqual({ day: 4, totalDays: 7 });
    expect(periodProgress(start, end, '2026-11-13T00:00:00Z')?.day).toBe(1);
    expect(periodProgress(start, end, '2027-01-01T00:00:00Z')?.day).toBe(30);
  });

  it('returns no counter when there is no valid analysed interval', () => {
    expect(periodProgress()).toBeUndefined();
    expect(periodProgress(start, end)).toBeUndefined();
    expect(periodProgress('invalid', end, start)).toBeUndefined();
    expect(periodProgress(start, start, start)).toBeUndefined();
    expect(periodProgress(end, start, start)).toBeUndefined();
  });
});
