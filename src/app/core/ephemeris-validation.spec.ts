import { describe, expect, it } from 'vitest';
import type { EphemerisSample } from './lunar-models';
import { interruptionEdges, validateEphemeris } from './ephemeris-validation';
import { calculateMetrics, classifyVisibility } from './visibility-metrics';

const BASE = Date.parse('2026-11-14T00:00:00.000Z');
function sample(minute: number, sun: number, earth: number): EphemerisSample {
  return {
    time: new Date(BASE + minute * 60_000).toISOString(),
    sunAzimuth: 0, sunElevation: sun,
    earthAzimuth: 180, earthElevation: earth,
  };
}

const config = (stepMinutes: number, marginDegrees = 0) => ({ stepMinutes, marginDegrees });

describe('Integrante 3: validación y cobertura científica', () => {
  it('V-001: cuatro puntos generan tres intervalos, sin contar dos veces el extremo', () => {
    const series = [sample(0, 2, 2), sample(60, -1, 2), sample(120, 2, -1), sample(180, 2, 2)];
    expect(validateEphemeris(series, 60).valid).toBe(true);
    expect(calculateMetrics(series, config(60))).toMatchObject({
      durationHours: 3, sunVisibleHours: 2, earthVisibleHours: 2,
      jointVisibleHours: 1, maxSunInterruptionHours: 1,
      maxEarthInterruptionHours: 1, sampleCount: 4,
    });
  });

  it('V-002: clasifica elevación estrictamente superior al margen', () => {
    const series = [sample(0, 0, 2), sample(60, 2, 2)];
    expect(classifyVisibility(series, 0)[0].sunVisible).toBe(false);
    expect(classifyVisibility(series, 2)[0].earthVisible).toBe(false);
  });

  it('V-003: identifica interrupciones truncadas al inicio y al final', () => {
    expect(interruptionEdges([false, true, true, true])).toEqual({ truncatedAtStart: true, truncatedAtEnd: false });
    expect(interruptionEdges([true, true, false, true])).toEqual({ truncatedAtStart: false, truncatedAtEnd: true });
    expect(interruptionEdges([false, false, false])).toEqual({ truncatedAtStart: true, truncatedAtEnd: true });
  });

  it('V-004: no acepta series vacías como cobertura comprobada', () => {
    const result = validateEphemeris([], 60);
    expect(result.valid).toBe(false);
    expect(result.issues.some(issue => issue.code === 'EMPTY_SERIES')).toBe(true);
  });

  it('V-005: detecta una muestra ausente en un muestreo de 10 minutos', () => {
    const result = validateEphemeris([sample(0, 2, 1), sample(10, 2, 1), sample(30, 2, 1)], 10);
    expect(result.valid).toBe(false);
    expect(result.issues.some(issue => issue.code === 'MISSING_SAMPLE')).toBe(true);
  });

  it('V-006: detecta duplicados y fechas desordenadas', () => {
    expect(validateEphemeris([sample(0, 1, 1), sample(0, 1, 1)], 10).issues.some(i => i.code === 'NON_MONOTONIC_TIME')).toBe(true);
    expect(validateEphemeris([sample(10, 1, 1), sample(0, 1, 1)], 10).issues.some(i => i.code === 'NON_MONOTONIC_TIME')).toBe(true);
  });

  it('V-007: rechaza elevaciones y azimuts no físicos o no finitos', () => {
    const bad = { ...sample(0, 1, 1), sunAzimuth: 360, earthElevation: Number.NaN };
    const codes = validateEphemeris([bad, sample(10, 1, 1)], 10).issues.map(i => i.code);
    expect(codes).toContain('INVALID_AZIMUTH');
    expect(codes).toContain('INVALID_ANGLE');
  });

  it('V-008: identifica fechas fuera de cobertura y fechas sin UTC', () => {
    const series = [sample(0, 1, 1), sample(60, 1, 1)];
    expect(validateEphemeris(series, 60, '2026-11-13T00:00:00Z', '2026-11-14T01:00:00Z').issues.some(i => i.code === 'OUTSIDE_COVERAGE')).toBe(true);
    const wrongUtc = { ...series[0], time: '2026-11-14T00:00:00' };
    expect(validateEphemeris([wrongUtc, series[1]], 60).issues.some(i => i.code === 'INVALID_TIME')).toBe(true);
  });

  it('V-009: calcula intervalos de 60, 10 y 1 minuto en una hora', () => {
    for (const step of [60, 10, 1]) {
      const series = Array.from({ length: 60 / step + 1 }, (_, i) => sample(i * step, 1, 1));
      expect(validateEphemeris(series, step).valid).toBe(true);
      expect(calculateMetrics(series, config(step)).durationHours).toBe(1);
      expect(calculateMetrics(series, config(step)).jointVisibleHours).toBe(1);
    }
  });

  it('V-010: aumentar margen de 0 a 5 grados no incrementa tiempos visibles', () => {
    const series = Array.from({ length: 7 }, (_, i) => sample(i * 60, i - 2, 4 - i));
    let previous = calculateMetrics(series, config(60, 0));
    for (let margin = 1; margin <= 5; margin++) {
      const current = calculateMetrics(series, config(60, margin));
      expect(current.sunVisibleHours).toBeLessThanOrEqual(previous.sunVisibleHours);
      expect(current.earthVisibleHours).toBeLessThanOrEqual(previous.earthVisibleHours);
      expect(current.jointVisibleHours).toBeLessThanOrEqual(previous.jointVisibleHours);
      previous = current;
    }
  });

  it('V-011: con datos incompletos no se certifica una duración del periodo', () => {
    const series = [sample(0, 1, 1), sample(60, 1, 1), sample(180, 1, 1)];
    expect(validateEphemeris(series, 60).valid).toBe(false);
    // calculateMetrics todavía no integra validateEphemeris: evitar publicar
    // sus duraciones como científicas hasta que se acuerde la integración.
  });

  it('V-012: rechaza intervalos nulos o negativos', () => {
    expect(validateEphemeris([sample(0, 1, 1)], 0).issues.some(i => i.code === 'INVALID_STEP')).toBe(true);
    expect(validateEphemeris([sample(0, 1, 1)], -1).issues.some(i => i.code === 'INVALID_STEP')).toBe(true);
  });
});
