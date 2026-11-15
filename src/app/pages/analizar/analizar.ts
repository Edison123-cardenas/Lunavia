import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  ANALYSIS_STEP_MINUTES,
  HORIZON_LABELS,
  AnalysisConfig,
  HorizonMode,
  ScenarioMetrics,
  TerrainHorizon,
  VisibilitySample,
} from '../../core/lunar-models';
import { LunarDataService } from '../../core/lunar-data.service';
import { LUNAR_SITES, getLunarSite } from '../../core/lunar-sites';
import { LunaviaStateService } from '../../core/lunavia-state.service';
import { calculateMetrics, classifyVisibility } from '../../core/visibility-metrics';
import { LunaviaHeader } from '../../shared/lunavia-header/lunavia-header';
import { HorizonScene } from './horizon-scene';
import { periodProgress } from './period-progress';

@Component({
  selector: 'app-analizar',
  standalone: true,
  imports: [CommonModule, FormsModule, LunaviaHeader, HorizonScene],
  templateUrl: './analizar.html',
  styleUrl: './analizar.css',
})
export class Analizar implements OnDestroy {
  readonly sites = LUNAR_SITES;
  readonly marginMarks = [0, 1, 2, 3, 4, 5];
  readonly horizonLabels = HORIZON_LABELS;
  readonly providerLabel: string;
  readonly providerStatus: string;
  config: AnalysisConfig;
  horizonMode: HorizonMode;
  appliedHorizonMode: HorizonMode = 'ideal';
  appliedTerrain?: TerrainHorizon;
  appliedMarginDegrees = 0;
  samples: VisibilitySample[] = [];
  visibility: VisibilitySample[] = [];
  metrics: ScenarioMetrics = this.emptyMetrics();
  currentIndex = 0;
  playing = false;
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly data: LunarDataService,
    private readonly state: LunaviaStateService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef,
  ) {
    this.providerLabel = data.providerLabel;
    this.providerStatus = data.providerStatus;
    this.horizonMode = state.horizonMode();
    this.config = {
      siteId: state.selectedSiteId(), start: state.startDate(), end: state.endDate(),
      stepMinutes: ANALYSIS_STEP_MINUTES, marginDegrees: state.marginDegrees(),
    };
    this.recalculate();
  }

  get site() { return getLunarSite(this.config.siteId); }
  get coverage() { return this.data.coverageFor([this.site.id]); }
  get hasTerrain() { return !!this.data.terrainFor(this.site.id); }
  get current(): VisibilitySample | undefined { return this.samples[this.currentIndex]; }
  get progressLabel(): string {
    const progress = periodProgress(this.samples[0]?.time, this.samples[this.samples.length - 1]?.time, this.current?.time);
    return progress ? `Día ${progress.day} de ${progress.totalDays}` : 'Sin datos';
  }

  recalculate(): void {
    this.stop();
    this.state.selectSite(this.config.siteId);
    this.state.startDate.set(this.config.start);
    this.state.endDate.set(this.config.end);
    this.appliedMarginDegrees = Number(this.config.marginDegrees);
    this.state.marginDegrees.set(this.appliedMarginDegrees);
    this.appliedHorizonMode = this.horizonMode;
    this.state.horizonMode.set(this.appliedHorizonMode);
    this.appliedTerrain = this.appliedHorizonMode === 'lola' ? this.data.terrainFor(this.site.id) : undefined;
    const horizon = this.appliedTerrain?.elevationDeg;
    const observations = this.appliedHorizonMode === 'lola' && !horizon
      ? []
      : this.data.generate(this.site, this.config);
    this.samples = classifyVisibility(observations, this.appliedMarginDegrees, horizon);
    this.visibility = this.samples.slice(0, -1);
    this.metrics = calculateMetrics(observations, this.config, horizon);
    this.currentIndex = Math.min(this.currentIndex, Math.max(this.samples.length - 1, 0));
  }

  togglePlay(): void {
    if (this.playing) { this.stop(); return; }
    if (!this.samples.length) return;
    this.playing = true;
    this.timer = setInterval(() => {
      this.currentIndex = (this.currentIndex + 1) % this.samples.length;
      this.cdr.markForCheck();
    }, 140);
  }

  stop(): void {
    this.playing = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  compare(): void { void this.router.navigate(['/comparar']); }

  formatTime(value?: string): string {
    if (!value) return 'Sin datos';
    return new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(value)) + ' UTC';
  }

  ngOnDestroy(): void { this.stop(); }

  private emptyMetrics(): ScenarioMetrics {
    return { durationHours: 0, sunVisibleHours: 0, earthVisibleHours: 0, jointVisibleHours: 0, maxSunInterruptionHours: 0, maxEarthInterruptionHours: 0, sampleCount: 0 };
  }
}
