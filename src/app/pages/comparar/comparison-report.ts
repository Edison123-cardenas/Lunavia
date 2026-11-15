import type { AnalysisConfig, ComparisonPriority, HorizonMode, LunarSite, ScenarioMetrics } from '../../core/lunar-models';

export interface ComparisonReport {
  exportedAt: string;
  model: string;
  warning: string;
  configuration: Omit<AnalysisConfig, 'siteId'> & { priority: ComparisonPriority; horizonMode?: HorizonMode };
  scenarios: [{ site: LunarSite; metrics: ScenarioMetrics }, { site: LunarSite; metrics: ScenarioMetrics }];
  conclusion: string;
  sources: string[];
}
