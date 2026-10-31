import { describe, expect, it } from 'vitest';
import { ScenarioMetrics } from '../../core/lunar-models';
import { advantageText, COMPARISON_ROWS, compareMetric, comparisonConclusion, ComparisonMetricKey } from './comparison-presentation';

const a: ScenarioMetrics = { durationHours: 720, sampleCount: 721, sunVisibleHours: 538, earthVisibleHours: 316, jointVisibleHours: 200, maxSunInterruptionHours: 182, maxEarthInterruptionHours: 255 };
const b: ScenarioMetrics = { durationHours: 720, sampleCount: 721, sunVisibleHours: 450, earthVisibleHours: 301, jointVisibleHours: 113, maxSunInterruptionHours: 270, maxEarthInterruptionHours: 263 };
const row = (key: ComparisonMetricKey) => COMPARISON_ROWS.find(item => item.key === key)!;

describe('comparison presentation', () => {
  it('calculates the extra visible hours for each visibility metric', () => {
    for (const [key, difference] of [['sunVisibleHours', 88], ['earthVisibleHours', 15], ['jointVisibleHours', 87]] as const) {
      const result = compareMetric(row(key), a, b);
      expect(result.status).toBe('a');
      expect(result.difference).toBe(difference);
      expect(advantageText(row(key), result.difference)).toContain(`${difference} h más`);
    }
  });

  it('prefers fewer interruption hours and describes the difference as fewer hours', () => {
    expect(compareMetric(row('maxSunInterruptionHours'), a, b)).toMatchObject({ status: 'a', difference: 88 });
    const earth = compareMetric(row('maxEarthInterruptionHours'), a, b);
    expect(earth).toMatchObject({ status: 'a', difference: 8 });
    expect(advantageText(row('maxEarthInterruptionHours'), earth.difference)).toBe('8 h menos sin ver la Tierra');
  });

  it('moves the winning side and explanation when A and B are exchanged', () => {
    for (const metric of COMPARISON_ROWS) {
      const result = compareMetric(metric, b, a);
      expect(result.status).toBe('b');
      expect(comparisonConclusion(metric, result, 'Shackleton Rim', 'Connecting Ridge')).toContain('Con esta prioridad, Connecting Ridge');
    }
  });

  it('reports a genuine tie, including valid zero-hour results, without awarding an advantage', () => {
    for (const metric of COMPARISON_ROWS) {
      const zero = { ...a, [metric.key]: 0 };
      const result = compareMetric(metric, zero, zero);
      expect(result.status).toBe('equal');
      expect(result.difference).toBe(0);
      expect(comparisonConclusion(metric, result, 'A', 'B')).toContain('No hay diferencia');
    }
  });

  it('does not confuse missing samples or an empty period with a tie', () => {
    for (const missing of [{ ...a, durationHours: 0, sampleCount: 0 }, { ...a, sampleCount: 1 }]) {
      const result = compareMetric(row('sunVisibleHours'), missing, b);
      expect(result.status).toBe('no-data');
      expect(comparisonConclusion(row('sunVisibleHours'), result, 'A', 'B')).toContain('Ajusta las fechas');
    }
  });

  it('rounds presentation differences to the same tenth-of-an-hour precision as the metrics', () => {
    const metric = row('sunVisibleHours');
    const result = compareMetric(metric, { ...a, sunVisibleHours: 0.3 }, { ...b, sunVisibleHours: 0.1 });
    expect(result.difference).toBe(0.2);
    expect(advantageText(metric, result.difference)).toContain('0,2 h');
    expect(compareMetric(metric, { ...a, sunVisibleHours: 0.30000000004 }, { ...b, sunVisibleHours: 0.3 }).status).toBe('equal');
  });

  it('includes the selected criterion, the winning region, both values and their difference', () => {
    const metric = row('maxEarthInterruptionHours');
    expect(comparisonConclusion(metric, compareMetric(metric, a, b), 'Connecting Ridge', 'Shackleton Rim')).toBe('Con esta prioridad, Connecting Ridge presenta 8 h menos sin ver la Tierra: 255 h frente a 263 h.');
  });
});
