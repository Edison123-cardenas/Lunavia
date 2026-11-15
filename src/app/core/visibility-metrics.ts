import { isAboveTerrain } from '../../../terrain/visibility';
import {
  AnalysisConfig,
  EphemerisSample,
  ScenarioMetrics,
  VisibilitySample,
} from './lunar-models';

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function longestHiddenRun(
  samples: readonly VisibilitySample[],
  key: 'sunVisible' | 'earthVisible',
  stepHours: number,
): number {
  let current = 0;
  let longest = 0;
  for (let index = 0; index < samples.length - 1; index += 1) {
    if (!samples[index][key]) {
      current += stepHours;
      longest = Math.max(longest, current);
    } else {
      current = 0;
    }
  }
  return round(longest);
}

export function classifyVisibility(
  samples: readonly EphemerisSample[],
  marginDegrees: number,
  horizon?: readonly number[],
): VisibilitySample[] {
  return samples.map((sample) => ({
    ...sample,
    sunVisible: horizon
      ? isAboveTerrain(sample.sunElevation, sample.sunAzimuth, horizon, marginDegrees)
      : sample.sunElevation > marginDegrees,
    earthVisible: horizon
      ? isAboveTerrain(sample.earthElevation, sample.earthAzimuth, horizon, marginDegrees)
      : sample.earthElevation > marginDegrees,
  }));
}

export function calculateMetrics(
  samples: readonly EphemerisSample[],
  config: Pick<AnalysisConfig, 'stepMinutes' | 'marginDegrees'>,
  horizon?: readonly number[],
): ScenarioMetrics {
  const visible = classifyVisibility(samples, config.marginDegrees, horizon);
  const intervals = Math.max(visible.length - 1, 0);
  const stepHours = config.stepMinutes / 60;
  let sunIntervals = 0;
  let earthIntervals = 0;
  let jointIntervals = 0;

  for (let index = 0; index < intervals; index += 1) {
    const sample = visible[index];
    if (sample.sunVisible) sunIntervals += 1;
    if (sample.earthVisible) earthIntervals += 1;
    if (sample.sunVisible && sample.earthVisible) jointIntervals += 1;
  }

  return {
    durationHours: round(intervals * stepHours),
    sunVisibleHours: round(sunIntervals * stepHours),
    earthVisibleHours: round(earthIntervals * stepHours),
    jointVisibleHours: round(jointIntervals * stepHours),
    maxSunInterruptionHours: longestHiddenRun(visible, 'sunVisible', stepHours),
    maxEarthInterruptionHours: longestHiddenRun(visible, 'earthVisible', stepHours),
    sampleCount: visible.length,
  };
}
