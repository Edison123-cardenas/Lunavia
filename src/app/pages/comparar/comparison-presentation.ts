import { ComparisonPriority, ScenarioMetrics } from '../../core/lunar-models';

export type ComparisonMetricKey = keyof Pick<ScenarioMetrics, 'sunVisibleHours' | 'maxSunInterruptionHours' | 'earthVisibleHours' | 'maxEarthInterruptionHours' | 'jointVisibleHours'>;
export interface ComparisonRow {
  key: ComparisonMetricKey;
  label: string;
  icon: 'sun' | 'sun-gap' | 'earth' | 'earth-gap' | 'joint';
  tone: 'solar' | 'terrestrial' | 'joint';
  higherIsBetter: boolean;
  priority: ComparisonPriority;
}
export interface MetricComparison {
  status: 'a' | 'b' | 'equal' | 'no-data';
  a: number;
  b: number;
  difference: number;
}
export const COMPARISON_ROWS: readonly ComparisonRow[] = [
  { key: 'sunVisibleHours', label: 'Sol visible', icon: 'sun', tone: 'solar', higherIsBetter: true, priority: 'sun-visible' },
  { key: 'maxSunInterruptionHours', label: 'Mayor tiempo sin ver el Sol', icon: 'sun-gap', tone: 'solar', higherIsBetter: false, priority: 'sun-interruption' },
  { key: 'earthVisibleHours', label: 'Tierra visible', icon: 'earth', tone: 'terrestrial', higherIsBetter: true, priority: 'earth-visible' },
  { key: 'maxEarthInterruptionHours', label: 'Mayor tiempo sin ver la Tierra', icon: 'earth-gap', tone: 'terrestrial', higherIsBetter: false, priority: 'earth-interruption' },
  { key: 'jointVisibleHours', label: 'Sol y Tierra visibles a la vez', icon: 'joint', tone: 'joint', higherIsBetter: true, priority: 'joint-visible' },
];
const hoursFormatter = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 });
export function formatHours(value: number): string { return hoursFormatter.format(value); }
const round = (value: number) => Math.round(value * 10) / 10;

export function compareMetric(row: ComparisonRow, metricsA: ScenarioMetrics, metricsB: ScenarioMetrics): MetricComparison {
  const a = round(metricsA[row.key]);
  const b = round(metricsB[row.key]);
  if (metricsA.sampleCount < 2 || metricsB.sampleCount < 2 || metricsA.durationHours <= 0 || metricsB.durationHours <= 0 || ![a, b].every(Number.isFinite)) {
    return { status: 'no-data', a, b, difference: 0 };
  }
  const difference = round(Math.abs(a - b));
  if (!difference) return { status: 'equal', a, b, difference: 0 };
  const aWins = row.higherIsBetter ? a > b : a < b;
  return { status: aWins ? 'a' : 'b', a, b, difference };
}

export function advantageText(row: ComparisonRow, difference: number): string {
  const hours = `${formatHours(difference)} h`;
  switch (row.key) {
    case 'sunVisibleHours': return `${hours} más de Sol visible`;
    case 'earthVisibleHours': return `${hours} más de Tierra visible`;
    case 'jointVisibleHours': return `${hours} más con Sol y Tierra visibles a la vez`;
    case 'maxSunInterruptionHours': return `${hours} menos sin ver el Sol`;
    case 'maxEarthInterruptionHours': return `${hours} menos sin ver la Tierra`;
  }
}

export function comparisonConclusion(row: ComparisonRow, result: MetricComparison, nameA: string, nameB: string): string {
  if (result.status === 'no-data') return 'Ajusta las fechas y actualiza la comparación para obtener resultados de ambas regiones.';
  if (result.status === 'equal') return `Ambas regiones tienen el mismo resultado en «${row.label}»: ${formatHours(result.a)} h. No hay diferencia bajo esta prioridad.`;
  const winner = result.status === 'a' ? nameA : nameB;
  const winnerValue = result.status === 'a' ? result.a : result.b;
  const otherValue = result.status === 'a' ? result.b : result.a;
  return `Con esta prioridad, ${winner} presenta ${advantageText(row, result.difference)}: ${formatHours(winnerValue)} h frente a ${formatHours(otherValue)} h.`;
}
