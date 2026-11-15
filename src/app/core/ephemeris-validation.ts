import type { EphemerisSample } from './lunar-models';

export type ValidationCode =
  | 'EMPTY_SERIES'
  | 'INVALID_STEP'
  | 'INVALID_TIME'
  | 'NON_MONOTONIC_TIME'
  | 'MISSING_SAMPLE'
  | 'INVALID_ANGLE'
  | 'INVALID_AZIMUTH'
  | 'OUTSIDE_COVERAGE';

export interface ValidationIssue {
  code: ValidationCode;
  index: number;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  coverageStart: string | null;
  coverageEnd: string | null;
}

/**
 * Independent validation of a sampled ephemeris series. It never fills absent
 * observations or turns missing scientific data into zeroes.
 *
 * Expected sampling is fixed. For a different cadence, validate against the
 * cadence documented by the upstream provider, not a UI-only setting.
 */
export function validateEphemeris(
  samples: readonly EphemerisSample[],
  stepMinutes: number,
  requestedStart?: string,
  requestedEnd?: string,
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const add = (code: ValidationCode, index: number, message: string): void => {
    issues.push({ code, index, message });
  };

  if (!Number.isFinite(stepMinutes) || stepMinutes <= 0) {
    add('INVALID_STEP', -1, 'El paso debe ser un número positivo de minutos.');
  }
  if (samples.length === 0) {
    add('EMPTY_SERIES', -1, 'Sin datos: la serie está vacía.');
    return { valid: false, issues, coverageStart: null, coverageEnd: null };
  }

  const times = samples.map((sample, index) => {
    const time = Date.parse(sample.time);
    if (!Number.isFinite(time) || !/^\d{4}-\d{2}-\d{2}T.*Z$/.test(sample.time)) {
      add('INVALID_TIME', index, 'La fecha debe ser ISO 8601 en UTC (Z).');
    }
    for (const field of ['sunElevation', 'earthElevation'] as const) {
      const angle = sample[field];
      if (!Number.isFinite(angle) || angle < -90 || angle > 90) {
        add('INVALID_ANGLE', index, `${field} debe estar entre -90° y 90°.`);
      }
    }
    for (const field of ['sunAzimuth', 'earthAzimuth'] as const) {
      const azimuth = sample[field];
      if (!Number.isFinite(azimuth) || azimuth < 0 || azimuth >= 360) {
        add('INVALID_AZIMUTH', index, `${field} debe estar entre 0° y menos de 360°.`);
      }
    }
    return time;
  });

  const expectedMs = stepMinutes * 60_000;
  for (let index = 1; index < times.length; index += 1) {
    if (!Number.isFinite(times[index]) || !Number.isFinite(times[index - 1])) continue;
    const difference = times[index] - times[index - 1];
    if (difference <= 0) {
      add('NON_MONOTONIC_TIME', index, 'Los instantes deben ser estrictamente crecientes.');
    } else if (Number.isFinite(expectedMs) && expectedMs > 0 && difference !== expectedMs) {
      add('MISSING_SAMPLE', index, `Intervalo observado ${difference / 60_000} min; esperado ${stepMinutes} min.`);
    }
  }

  const parseBoundary = (value: string | undefined): number | null => {
    if (value === undefined) return null;
    const time = Date.parse(value);
    return Number.isFinite(time) ? time : NaN;
  };
  const start = parseBoundary(requestedStart);
  const end = parseBoundary(requestedEnd);
  if ((start !== null && !Number.isFinite(start)) || (end !== null && !Number.isFinite(end)) ||
      (start !== null && end !== null && start >= end)) {
    add('OUTSIDE_COVERAGE', -1, 'El periodo solicitado no es válido.');
  } else {
    if (start !== null && times[0] !== start) {
      add('OUTSIDE_COVERAGE', 0, 'El inicio solicitado no coincide con el inicio de la serie.');
    }
    if (end !== null && times[times.length - 1] !== end) {
      add('OUTSIDE_COVERAGE', times.length - 1, 'El final solicitado no coincide con el final de la serie.');
    }
  }

  return {
    valid: issues.length === 0,
    issues,
    coverageStart: Number.isFinite(times[0]) ? new Date(times[0]).toISOString() : null,
    coverageEnd: Number.isFinite(times[times.length - 1]) ? new Date(times[times.length - 1]).toISOString() : null,
  };
}

/** True if a hidden interval starts or ends at the selected period boundary. */
export function interruptionEdges(
  visibility: readonly boolean[],
): { truncatedAtStart: boolean; truncatedAtEnd: boolean } {
  if (visibility.length < 2) return { truncatedAtStart: false, truncatedAtEnd: false };
  // The final observation is the right-hand endpoint, not another duration.
  return {
    truncatedAtStart: !visibility[0],
    truncatedAtEnd: !visibility[visibility.length - 2],
  };
}
