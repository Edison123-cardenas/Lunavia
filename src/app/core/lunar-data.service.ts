import { Injectable } from '@angular/core';
import { AnalysisConfig, EphemerisSample, LunarSite } from './lunar-models';

const DAY_MS = 86_400_000;
const SYNODIC_MONTH_DAYS = 29.530588;

function degrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

function wrapDegrees(value: number): number {
  return ((value % 360) + 360) % 360;
}

/**
 * Offline exploratory geometry provider.
 *
 * It keeps the complete application usable without network access and exposes
 * the same sample contract expected from a future JPL Horizons preprocessing
 * pipeline. It is intentionally labelled as an exploratory model in the UI:
 * it must not be presented as a Horizons result or operational prediction.
 */
@Injectable({ providedIn: 'root' })
export class LunarDataService {
  readonly providerLabel = 'Simulación educativa local';
  readonly providerStatus = 'Datos ilustrativos para la demostración de interfaz';

  generate(site: LunarSite, config: AnalysisConfig): EphemerisSample[] {
    const start = new Date(`${config.start}T00:00:00Z`);
    const end = new Date(`${config.end}T00:00:00Z`);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      return [];
    }

    const stepMs = Math.max(10, config.stepMinutes) * 60_000;
    const samples: EphemerisSample[] = [];
    const epoch = Date.UTC(2026, 0, 1);
    const longitudePhase = (site.longitude * Math.PI) / 180;
    const polarOffset = 90 + site.latitude;
    const siteBias = site.id === 'site01' ? 0.36 : 0.12;

    for (let time = start.getTime(); time <= end.getTime(); time += stepMs) {
      const days = (time - epoch) / DAY_MS;
      const lunarPhase = (days / SYNODIC_MONTH_DAYS) * Math.PI * 2 + longitudePhase;
      const nodalPhase = (days / 27.21222) * Math.PI * 2;
      const librationPhase = (days / 27.55455) * Math.PI * 2 + longitudePhase * 0.2;

      // Low solar angles and terrestrial libration are represented to make the
      // interaction meaningful. Values are not a replacement for ephemerides.
      const sunElevation =
        polarOffset +
        siteBias +
        1.34 * Math.sin(lunarPhase) +
        0.18 * Math.sin(nodalPhase * 2 + longitudePhase);
      const earthElevation =
        polarOffset * 0.62 +
        2.7 * Math.sin(librationPhase) +
        0.72 * Math.sin(nodalPhase * 0.5 + longitudePhase);

      samples.push({
        time: new Date(time).toISOString(),
        sunAzimuth: wrapDegrees(degrees(lunarPhase) + 90),
        sunElevation,
        earthAzimuth: wrapDegrees(180 - site.longitude + 7.2 * Math.sin(librationPhase * 0.73)),
        earthElevation,
      });
    }
    return samples;
  }
}
