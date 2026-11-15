import { Injectable } from '@angular/core';
import { validateEphemeris } from './ephemeris-validation';
import type {
  AnalysisConfig,
  EphemerisCoverage,
  EphemerisSample,
  LunarSite,
  TerrainHorizon,
} from './lunar-models';
import { LunarDataService } from './lunar-data.service';
import { LUNAR_SITES } from './lunar-sites';

interface HorizonsSeries {
  metadata: EphemerisCoverage & {
    siteId: string;
    latitudeDegrees: number;
    longitudeEastDegrees: number;
    stepMinutes: number;
    observerFrame?: string;
    observerLunarRadiusM?: number;
    observerAltitudeKmAboveReference?: number;
  };
  samples: EphemerisSample[];
  terrainHorizon?: TerrainHorizon;
}

@Injectable()
export class HorizonsLunarDataService extends LunarDataService {
  override readonly providerLabel = 'NASA/JPL Horizons';
  override readonly providerStatus =
    'Efemérides descargadas · centros aparentes';

  private readonly seriesBySite = new Map<string, HorizonsSeries>();

  async preload(): Promise<void> {
    await Promise.all(LUNAR_SITES.map((site) => this.loadSite(site)));
  }

  override terrainFor(siteId: string): TerrainHorizon | undefined {
    return this.seriesBySite.get(siteId)?.terrainHorizon;
  }

  override coverageFor(siteIds: readonly string[]): EphemerisCoverage | undefined {
    const series = siteIds.map((id) => this.seriesBySite.get(id)).filter((item) => item !== undefined);
    if (!series.length || series.length !== siteIds.length) return undefined;

    const start = Math.max(...series.map(({ metadata }) => Date.parse(metadata.coverageStart)));
    const end = Math.min(...series.map(({ metadata }) => Date.parse(metadata.coverageEnd)));
    if (end <= start) return undefined;
    return {
      coverageStart: new Date(start).toISOString(),
      coverageEnd: new Date(end).toISOString(),
    };
  }

  override generate(site: LunarSite, config: AnalysisConfig): EphemerisSample[] {
    const series = this.seriesBySite.get(site.id);
    if (!series || config.siteId !== site.id) return [];

    const { stepMinutes: baseStep, coverageStart, coverageEnd } = series.metadata;
    const step = config.stepMinutes;
    if (!Number.isInteger(step) || step <= 0 || step % baseStep !== 0) return [];

    const start = Date.parse(config.start + 'T00:00:00.000Z');
    const end = Date.parse(config.end + 'T00:00:00.000Z');
    const first = Date.parse(coverageStart);
    const last = Date.parse(coverageEnd);
    if (!(first <= start && start < end && end <= last)) return [];

    const baseStepMs = baseStep * 60_000;
    const startIndex = (start - first) / baseStepMs;
    const endIndex = (end - first) / baseStepMs;
    const stride = step / baseStep;
    if (!Number.isInteger(startIndex) || !Number.isInteger(endIndex) ||
        (endIndex - startIndex) % stride !== 0) {
      return [];
    }

    const result: EphemerisSample[] = [];
    for (let i = startIndex; i <= endIndex; i += stride) {
      result.push({ ...series.samples[i] });
    }
    return result;
  }

  private async loadSite(site: LunarSite): Promise<void> {
    try {
      const url = new URL('data/horizons/' + site.id + '.json', document.baseURI);
      const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error('HTTP ' + response.status);

      const series: unknown = await response.json();
      if (!this.isValidSeries(series, site)) {
        throw new Error('Serie incompleta o incompatible con el sitio');
      }
      this.seriesBySite.set(site.id, {
        ...series,
        terrainHorizon: this.matchingTerrain(series),
      });
    } catch (error) {
      // Failed loads remain unavailable. In particular, do not synthesize samples.
      this.seriesBySite.delete(site.id);
      console.error('No se pudo cargar Horizons para ' + site.id, error);
    }
  }

  private matchingTerrain({ metadata, terrainHorizon: profile }: HorizonsSeries): TerrainHorizon | undefined {
    if (
      profile?.validated !== true ||
      profile.siteId !== metadata.siteId ||
      profile.latitudeDeg !== metadata.latitudeDegrees ||
      profile.longitudeEastDeg !== metadata.longitudeEastDegrees ||
      profile.frame !== 'MOON_ME / DE421' ||
      profile.frame !== metadata.observerFrame ||
      profile.lunarRadiusM !== 1_737_400 ||
      profile.lunarRadiusM !== metadata.observerLunarRadiusM ||
      profile.azimuthConvention !== 'degrees clockwise from local north' ||
      !Number.isFinite(profile.observerHeightAboveGroundM) ||
      profile.observerHeightAboveGroundM < 0 ||
      !Number.isFinite(profile.observerHeightAboveReferenceM) ||
      profile.observerHeightAboveReferenceM / 1000 !== metadata.observerAltitudeKmAboveReference ||
      !Number.isFinite(profile.reachM) ||
      !Number.isFinite(profile.stepM) ||
      profile.stepM <= 0 ||
      profile.reachM <= profile.stepM ||
      !Array.isArray(profile.elevationDeg) ||
      profile.elevationDeg.length !== 360 ||
      !profile.elevationDeg.every((angle) => Number.isFinite(angle) && Math.abs(angle) <= 90)
    ) {
      return undefined;
    }
    return profile;
  }

  private isValidSeries(value: unknown, site: LunarSite): value is HorizonsSeries {
    if (!value || typeof value !== 'object') return false;
    const { metadata, samples } = value as Partial<HorizonsSeries>;
    if (
      !metadata ||
      metadata.siteId !== site.id ||
      metadata.latitudeDegrees !== site.latitude ||
      metadata.longitudeEastDegrees !== site.longitude ||
      !Number.isInteger(metadata.stepMinutes) ||
      metadata.stepMinutes <= 0 ||
      typeof metadata.coverageStart !== 'string' ||
      typeof metadata.coverageEnd !== 'string' ||
      !Array.isArray(samples) ||
      samples.length < 2 ||
      samples.some((sample) => !sample || typeof sample.time !== 'string')
    ) {
      return false;
    }
    const validated = validateEphemeris(
      samples,
      metadata.stepMinutes,
      metadata.coverageStart,
      metadata.coverageEnd,
    );
    return (
      validated.valid &&
      validated.coverageStart === metadata.coverageStart &&
      validated.coverageEnd === metadata.coverageEnd
    );
  }
}
