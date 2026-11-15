import { afterEach, describe, expect, it, vi } from 'vitest';
import { HorizonsLunarDataService } from './horizons-lunar-data.service';
import type { AnalysisConfig, LunarSite } from './lunar-models';
import { getLunarSite } from './lunar-sites';

const site01 = getLunarSite('site01');
const site04 = getLunarSite('site04');
const config: AnalysisConfig = {
  siteId: site01.id,
  start: '2026-11-14',
  end: '2026-11-15',
  stepMinutes: 60,
  marginDegrees: 0,
};

function makeSeries(site: LunarSite) {
  const coverageStart = config.start + 'T00:00:00.000Z';
  const coverageEnd = config.end + 'T00:00:00.000Z';
  return {
    metadata: {
      siteId: site.id,
      latitudeDegrees: site.latitude,
      longitudeEastDegrees: site.longitude,
      coverageStart,
      coverageEnd,
      stepMinutes: 10,
    },
    samples: Array.from({ length: 145 }, (_, index) => ({
      time: new Date(Date.parse(coverageStart) + index * 600_000).toISOString(),
      sunAzimuth: 90,
      sunElevation: 1,
      earthAzimuth: 180,
      earthElevation: -1,
    })),
  };
}

function serveSeries(siteA = makeSeries(site01), siteB = makeSeries(site04)) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) =>
    Response.json(String(url).endsWith('site01.json') ? siteA : siteB),
  );
}

afterEach(() => vi.restoreAllMocks());

describe('HorizonsLunarDataService', () => {
  it('includes both boundaries and takes the requested stride from the saved observations', async () => {
    const saved = makeSeries(site01);
    serveSeries(saved);
    const provider = new HorizonsLunarDataService();
    await provider.preload();

    expect(provider.generate(site01, { ...config, stepMinutes: 10 })).toEqual(saved.samples);
    expect(provider.generate(site01, config)).toEqual(
      saved.samples.filter((_, index) => index % 6 === 0),
    );
    expect(provider.coverageFor([site01.id, site04.id])).toEqual({
      coverageStart: saved.metadata.coverageStart,
      coverageEnd: saved.metadata.coverageEnd,
    });
  });

  it('returns no samples for incompatible steps or uncovered or reversed periods', async () => {
    serveSeries();
    const provider = new HorizonsLunarDataService();
    await provider.preload();

    expect(provider.generate(site01, { ...config, stepMinutes: 1 })).toEqual([]);
    expect(provider.generate(site01, { ...config, end: '2026-11-16' })).toEqual([]);
    expect(provider.generate(site01, { ...config, end: config.start })).toEqual([]);
  });

  it('uses a relief profile only with the same site, frame, radius and altitude as the series', async () => {
    const terrain = {
      siteId: site01.id,
      latitudeDeg: site01.latitude,
      longitudeEastDeg: site01.longitude,
      observerHeightAboveGroundM: 1,
      observerHeightAboveReferenceM: 1900,
      frame: 'MOON_ME / DE421',
      lunarRadiusM: 1_737_400,
      azimuthConvention: 'degrees clockwise from local north',
      reachM: 120_000,
      stepM: 2.5,
      validated: true,
      elevationDeg: Array<number>(360).fill(0),
    };
    const saved = makeSeries(site01);
    const aligned = {
      ...saved,
      metadata: {
        ...saved.metadata, observerFrame: terrain.frame, observerLunarRadiusM: terrain.lunarRadiusM,
        observerAltitudeKmAboveReference: terrain.observerHeightAboveReferenceM / 1000,
      },
      terrainHorizon: terrain,
    };
    serveSeries(aligned);
    const provider = new HorizonsLunarDataService();
    await provider.preload();
    expect(provider.terrainFor(site01.id)).toEqual(terrain);
    expect(provider.terrainFor(site04.id)).toBeUndefined();

    const incompatible = { ...aligned, metadata: { ...aligned.metadata, observerAltitudeKmAboveReference: 0 } };
    vi.mocked(globalThis.fetch).mockImplementation(async (url) =>
      Response.json(String(url).endsWith('site01.json') ? incompatible : makeSeries(site04)),
    );
    await provider.preload();
    expect(provider.terrainFor(site01.id)).toBeUndefined();
    expect(provider.generate(site01, config)).toHaveLength(25);
  });

  it('rejects a broken series without discarding a valid site or synthesizing missing results', async () => {
    const broken = makeSeries(site04);
    broken.samples.splice(6, 1);
    serveSeries(makeSeries(site01), broken);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const provider = new HorizonsLunarDataService();
    await provider.preload();

    expect(provider.generate(site01, config)).toHaveLength(25);
    expect(provider.generate(site04, { ...config, siteId: site04.id })).toEqual([]);
    expect(provider.coverageFor([site01.id, site04.id])).toBeUndefined();
  });
});
