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
