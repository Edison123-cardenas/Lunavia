export interface LunarSite {
  id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  sourceLabel: string;
  sourceUrl: string;
  roiBoundsMeters: {
    xMin: number;
    xMax: number;
    yMin: number;
    yMax: number;
  };
  summary: string;
}

export interface EphemerisSample {
  time: string;
  sunAzimuth: number;
  sunElevation: number;
  earthAzimuth: number;
  earthElevation: number;
}

export interface EphemerisCoverage {
  coverageStart: string;
  coverageEnd: string;
}

export const ANALYSIS_STEP_MINUTES = 60;

export type HorizonMode = 'ideal' | 'lola';

export const HORIZON_LABELS: Record<HorizonMode, string> = {
  ideal: 'Horizonte ideal',
  lola: 'Relieve LOLA',
};

export interface TerrainHorizon {
  siteId: string;
  latitudeDeg: number;
  longitudeEastDeg: number;
  observerHeightAboveGroundM: number;
  observerHeightAboveReferenceM: number;
  frame: string;
  lunarRadiusM: number;
  azimuthConvention: string;
  reachM: number;
  stepM: number;
  elevationDeg: readonly number[];
  validated: boolean;
}

export interface AnalysisConfig {
  siteId: string;
  start: string;
  end: string;
  stepMinutes: number;
  marginDegrees: number;
}

export interface ScenarioMetrics {
  durationHours: number;
  sunVisibleHours: number;
  earthVisibleHours: number;
  jointVisibleHours: number;
  maxSunInterruptionHours: number;
  maxEarthInterruptionHours: number;
  sampleCount: number;
}

export interface VisibilitySample extends EphemerisSample {
  sunVisible: boolean;
  earthVisible: boolean;
}

export type ComparisonPriority =
  | 'sun-visible'
  | 'earth-visible'
  | 'joint-visible'
  | 'sun-interruption'
  | 'earth-interruption';
