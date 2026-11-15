import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ANALYSIS_STEP_MINUTES,
  HORIZON_LABELS,
  AnalysisConfig,
  ComparisonPriority,
  HorizonMode,
  ScenarioMetrics,
} from '../../core/lunar-models';
import { LunarDataService } from '../../core/lunar-data.service';
import { LUNAR_SITES, getLunarSite } from '../../core/lunar-sites';
import { LunaviaStateService } from '../../core/lunavia-state.service';
import { calculateMetrics } from '../../core/visibility-metrics';
import { LunaviaHeader } from '../../shared/lunavia-header/lunavia-header';
import { advantageText, COMPARISON_ROWS, compareMetric, comparisonConclusion, ComparisonMetricKey, ComparisonRow, formatHours } from './comparison-presentation';
import type { ComparisonReport } from './comparison-report';

@Component({
  selector: 'app-comparar',
  standalone: true,
  imports: [CommonModule, FormsModule, LunaviaHeader],
  templateUrl: './comparar.html',
  styleUrl: './comparar.css',
})
export class Comparar {
  readonly sites = LUNAR_SITES;
  readonly rows = COMPARISON_ROWS;
  readonly marginMarks = [0, 1, 2, 3, 4, 5];
  readonly horizonLabels = HORIZON_LABELS;
  readonly priorities: { value: ComparisonPriority; label: string }[] = [
    { value: 'earth-interruption', label: 'Menor tiempo sin ver la Tierra' },
    { value: 'sun-interruption', label: 'Menor tiempo sin ver el Sol' },
    { value: 'sun-visible', label: 'Más Sol visible' },
    { value: 'earth-visible', label: 'Más Tierra visible' },
    { value: 'joint-visible', label: 'Más tiempo con Sol y Tierra a la vez' },
  ];
  siteAId: string;
  siteBId: string;
  start: string;
  end: string;
  margin: number;
  horizonMode: HorizonMode;
  priority: ComparisonPriority = 'earth-interruption';
  metricsA: ScenarioMetrics;
  metricsB: ScenarioMetrics;
  exportingPdf = false;
  pdfError = '';

  private appliedConfiguration!: Omit<AnalysisConfig, 'siteId'> & { horizonMode: HorizonMode };

  constructor(readonly data: LunarDataService, private readonly state: LunaviaStateService, private readonly cdr: ChangeDetectorRef) {
    this.siteAId = state.selectedSiteId();
    this.siteBId = state.comparisonSiteId();
    this.start = state.startDate();
    this.end = state.endDate();
    this.margin = state.marginDegrees();
    this.horizonMode = state.horizonMode();
    this.metricsA = this.emptyMetrics();
    this.metricsB = this.emptyMetrics();
    this.recalculate();
  }

  get siteA() { return getLunarSite(this.siteAId); }
  get siteB() { return getLunarSite(this.siteBId); }
  get coverage() { return this.data.coverageFor([this.siteA.id, this.siteB.id]); }
  get hasTerrain() { return !!this.data.terrainFor(this.siteA.id) && !!this.data.terrainFor(this.siteB.id); }
  get appliedHorizonMode(): HorizonMode { return this.appliedConfiguration.horizonMode; }
  get stepMinutes(): number { return this.appliedConfiguration.stepMinutes; }
  get hasResults(): boolean { return this.metricsA.sampleCount > 1 && this.metricsB.sampleCount > 1; }
  get hasPendingChanges(): boolean {
    return this.start !== this.appliedConfiguration.start ||
      this.end !== this.appliedConfiguration.end ||
      Number(this.margin) !== this.appliedConfiguration.marginDegrees ||
      this.horizonMode !== this.appliedHorizonMode;
  }
  get priorityRow(): ComparisonRow { return this.rows.find(row => row.priority === this.priority) ?? this.rows[3]; }
  get decision() { return compareMetric(this.priorityRow, this.metricsA, this.metricsB); }
  get decisionTitle(): string {
    if (this.decision.status === 'no-data') return 'No hay datos para comparar';
    if (this.decision.status === 'equal') return 'Mismo resultado en esta prioridad';
    return advantageText(this.priorityRow, this.decision.difference);
  }
  get decisionMark(): string { return this.decision.status === 'a' ? 'A' : this.decision.status === 'b' ? 'B' : this.decision.status === 'equal' ? '=' : '—'; }
  get recommendation(): string { return comparisonConclusion(this.priorityRow, this.decision, this.siteA.name, this.siteB.name); }

  recalculate(): void {
    if (this.siteAId === this.siteBId) this.siteBId = this.siteAId === 'site01' ? 'site04' : 'site01';
    const base: Omit<AnalysisConfig, 'siteId'> = {
      start: this.start, end: this.end, stepMinutes: ANALYSIS_STEP_MINUTES, marginDegrees: Number(this.margin),
    };
    const configA: AnalysisConfig = { ...base, siteId: this.siteAId };
    const configB: AnalysisConfig = { ...base, siteId: this.siteBId };
    if (this.horizonMode === 'lola' && !this.hasTerrain) {
      this.metricsA = this.emptyMetrics();
      this.metricsB = this.emptyMetrics();
    } else {
      const horizonA = this.horizonMode === 'lola' ? this.data.terrainFor(this.siteA.id)?.elevationDeg : undefined;
      const horizonB = this.horizonMode === 'lola' ? this.data.terrainFor(this.siteB.id)?.elevationDeg : undefined;
      this.metricsA = calculateMetrics(this.data.generate(this.siteA, configA), configA, horizonA);
      this.metricsB = calculateMetrics(this.data.generate(this.siteB, configB), configB, horizonB);
    }
    this.appliedConfiguration = { ...base, horizonMode: this.horizonMode };
    this.state.selectSite(this.siteAId); this.state.addComparisonSite(this.siteBId);
    this.state.startDate.set(this.start); this.state.endDate.set(this.end); this.state.marginDegrees.set(Number(this.margin));
    this.state.horizonMode.set(this.appliedHorizonMode);
  }

  selectSite(side: 'a' | 'b', id: string): void {
    if (side === 'a') this.siteAId = id;
    else this.siteBId = id;
    this.recalculate();
  }
  value(metrics: ScenarioMetrics, key: ComparisonMetricKey): string { return this.hasResults ? formatHours(metrics[key]) : '—'; }
  betterClass(row: ComparisonRow, side: 'a' | 'b'): boolean { return compareMetric(row, this.metricsA, this.metricsB).status === side; }
  isEqual(row: ComparisonRow): boolean { return compareMetric(row, this.metricsA, this.metricsB).status === 'equal'; }
  differenceText(row: ComparisonRow, side: 'a' | 'b'): string {
    const result = compareMetric(row, this.metricsA, this.metricsB);
    if (result.status === 'no-data') return '';
    if (result.status === 'equal') return 'Sin diferencia entre regiones';
    return result.status === side ? advantageText(row, result.difference) : '';
  }

  exportResults(): void {
    if (!this.hasResults) return;
    this.downloadFile(new Blob([JSON.stringify(this.createReport(), null, 2)], { type: 'application/json' }), 'lunavia-comparacion.json');
  }

  async exportPdf(): Promise<void> {
    if (!this.hasResults || this.exportingPdf) return;
    const report = this.createReport();
    this.exportingPdf = true;
    this.pdfError = '';
    try {
      const { createComparisonPdf } = await import('./comparison-pdf');
      const bytes = await createComparisonPdf(report);
      this.downloadFile(new Blob([new Uint8Array(bytes).buffer], { type: 'application/pdf' }), 'lunavia-comparacion.pdf');
    } catch {
      this.pdfError = 'No se pudo generar el PDF. Intenta de nuevo.';
    } finally {
      this.exportingPdf = false;
      this.cdr.markForCheck();
    }
  }

  private createReport(): ComparisonReport {
    // Both formats capture the same calculated state, even if a field has unsubmitted edits.
    return {
      exportedAt: new Date().toISOString(), model: this.data.providerLabel,
      warning: this.data.providerStatus, configuration: { ...this.appliedConfiguration, priority: this.priority },
      scenarios: [{ site: { ...this.siteA }, metrics: { ...this.metricsA } }, { site: { ...this.siteB }, metrics: { ...this.metricsB } }],
      conclusion: this.recommendation,
      sources: [
        'https://pgda.gsfc.nasa.gov/products/78',
        'https://ssd.jpl.nasa.gov/horizons/',
        ...(this.appliedHorizonMode === 'lola' ? ['https://pgda.gsfc.nasa.gov/products/90'] : []),
      ],
    };
  }

  private downloadFile(file: Blob, name: string): void {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a'); link.href = url; link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private emptyMetrics(): ScenarioMetrics { return { durationHours: 0, sunVisibleHours: 0, earthVisibleHours: 0, jointVisibleHours: 0, maxSunInterruptionHours: 0, maxEarthInterruptionHours: 0, sampleCount: 0 }; }
}
