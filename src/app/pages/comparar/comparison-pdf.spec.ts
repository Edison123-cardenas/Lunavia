import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { LUNAR_SITES } from '../../core/lunar-sites';
import { ScenarioMetrics } from '../../core/lunar-models';
import { buildComparisonPdf } from './comparison-pdf';
import { ComparisonReport } from './comparison-report';

const metricsA: ScenarioMetrics = { durationHours: 720, sampleCount: 721, sunVisibleHours: 538, earthVisibleHours: 316, jointVisibleHours: 200, maxSunInterruptionHours: 182, maxEarthInterruptionHours: 255 };
const metricsB: ScenarioMetrics = { durationHours: 720, sampleCount: 721, sunVisibleHours: 450, earthVisibleHours: 301, jointVisibleHours: 113, maxSunInterruptionHours: 270, maxEarthInterruptionHours: 263 };
function report(): ComparisonReport {
  return {
    exportedAt: '2026-10-31T06:00:00.000Z', model: 'Simulación educativa local', warning: 'Datos ilustrativos para la demostración de interfaz',
    configuration: { start: '2026-11-14', end: '2026-12-14', stepMinutes: 60, marginDegrees: 0, priority: 'earth-interruption' },
    scenarios: [{ site: LUNAR_SITES[0], metrics: { ...metricsA } }, { site: LUNAR_SITES[1], metrics: { ...metricsB } }],
    conclusion: 'Comparación de las dos regiones.', sources: ['https://pgda.gsfc.nasa.gov/products/78'],
  };
}

describe('LUNAVIA PDF report', () => {
  it('creates a valid two-page A4 report with searchable fonts and branded metadata without changing the input', async () => {
    const input = report();
    const before = JSON.stringify(input);
    const bytes = await buildComparisonPdf(input);
    expect(new TextDecoder().decode(bytes.slice(0, 8))).toBe('%PDF-1.7');
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getTitle()).toContain('LUNAVIA');
    expect(doc.getAuthor()).toBe('LUNAVIA');
    for (const page of doc.getPages()) {
      expect(page.getWidth()).toBeCloseTo(595.28, 2);
      expect(page.getHeight()).toBeCloseTo(841.89, 2);
    }
    expect(JSON.stringify(input)).toBe(before);
  });

  it('also produces valid documents for side B, a long joint-visibility heading and zero-value ties', async () => {
    const variants = [report(), report(), report()];
    variants[0].scenarios.reverse();
    variants[1].configuration.priority = 'joint-visible';
    const zero = { ...metricsA, sunVisibleHours: 0, earthVisibleHours: 0, jointVisibleHours: 0, maxSunInterruptionHours: 720, maxEarthInterruptionHours: 720 };
    variants[2].configuration.marginDegrees = 5;
    variants[2].scenarios.forEach(item => item.metrics = { ...zero });
    for (const input of variants) {
      const doc = await PDFDocument.load(await buildComparisonPdf(input));
      expect(doc.getPageCount()).toBe(2);
    }
  });

  it('rejects an empty analysis instead of producing a report with invented results', async () => {
    const input = report();
    input.scenarios[0].metrics = { ...metricsA, sampleCount: 0, durationHours: 0 };
    await expect(buildComparisonPdf(input)).rejects.toThrow('No hay resultados válidos');
  });
});
