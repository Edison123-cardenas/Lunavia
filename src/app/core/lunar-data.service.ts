import { Injectable } from '@angular/core';
import type { AnalysisConfig, EphemerisCoverage, EphemerisSample, LunarSite, TerrainHorizon } from './lunar-models';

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
 * Standalone model for educational use. The app uses a separate provider
 * backed by the saved Horizons files.
 */
@Injectable({ providedIn: 'root' })
export class LunarDataService {
  readonly providerLabel: string = 'Simulación educativa local';
  readonly providerStatus: string = 'Datos ilustrativos para la demostración de interfaz';

  coverageFor(_siteIds: readonly string[]): EphemerisCoverage | undefined {
    return undefined;
  }

  terrainFor(_siteId: string): TerrainHorizon | undefined {
    return undefined;
  }

  generate(site: LunarSite, config: AnalysisConfig): EphemerisSample[] {
    const start = new Date(`${config.start}T00:00:00Z`);
    const end = new Date(`${config.end}T00:00:00Z`);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      return [];
    }

    if (!Number.isInteger(config.stepMinutes) || config.stepMinutes <= 0) return [];
    const stepMs = config.stepMinutes * 60_000;
    if ((end.getTime() - start.getTime()) % stepMs !== 0) return [];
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
