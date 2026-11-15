import { PDFDocument, PDFFont, PDFPage, rgb, RGB, StandardFonts } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { HORIZON_LABELS } from '../../core/lunar-models';
import { advantageText, COMPARISON_ROWS, compareMetric, comparisonConclusion, formatHours } from './comparison-presentation';
import { ComparisonReport } from './comparison-report';

const W = 595.28;
const H = 841.89;
const M = 34;
const INNER = W - M * 2;
const color = (hex: string): RGB => rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
const C = {
  background: color('07111f'), panel: color('0e2033'), panelLight: color('12283d'), border: color('2b465f'),
  white: color('f5f8ff'), muted: color('afc2d8'), dim: color('8fa8c2'), gold: color('ffd568'),
  cyan: color('70ddec'), violet: color('bca9f4'), green: color('9be5b4'), track: color('263d53'),
};
const clean = (value: string) => value.replace(/[\u2010-\u2015]/g, '-').replace(/[\u00a0\u202f]/g, ' ').replace(/\u2026/g, '...');
const coordinate = (value: number) => new Intl.NumberFormat('es-EC', { maximumFractionDigits: 4 }).format(value);
export interface PdfReportAssets { headerJpeg?: Uint8Array; regularFont?: Uint8Array; boldFont?: Uint8Array; }

function lines(value: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const result: string[] = [];
  for (const paragraph of clean(value).split('\n')) {
    let line = '';
    for (let word of paragraph.split(/\s+/).filter(Boolean)) {
      while (font.widthOfTextAtSize(word, size) > maxWidth) {
        let cut = word.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(word.slice(0, cut), size) > maxWidth) cut--;
        if (line) { result.push(line); line = ''; }
        result.push(word.slice(0, cut)); word = word.slice(cut);
      }
      const candidate = line ? `${line} ${word}` : word;
      if (line && font.widthOfTextAtSize(candidate, size) > maxWidth) { result.push(line); line = word; }
      else line = candidate;
    }
    result.push(line);
  }
  return result;
}

function text(page: PDFPage, value: string, x: number, top: number, size: number, font: PDFFont, ink: RGB = C.white): void {
  page.drawText(clean(value), { x, y: H - top - size, size, font, color: ink });
}
function paragraph(page: PDFPage, value: string, x: number, top: number, width: number, size: number, font: PDFFont, ink: RGB = C.muted, leading = size * 1.4): number {
  const wrapped = lines(value, font, size, width);
  wrapped.forEach((line, index) => text(page, line, x, top + index * leading, size, font, ink));
  return top + wrapped.length * leading;
}
function rightText(page: PDFPage, value: string, right: number, top: number, size: number, font: PDFFont, ink: RGB = C.muted): void {
  text(page, value, right - font.widthOfTextAtSize(clean(value), size), top, size, font, ink);
}
function box(page: PDFPage, x: number, top: number, width: number, height: number, fill: RGB, border?: RGB, radius = 8): void {
  const r = Math.min(radius, height / 2, width / 2);
  const path = `M ${r},0 H ${width - r} Q ${width},0 ${width},${r} V ${height - r} Q ${width},${height} ${width - r},${height} H ${r} Q 0,${height} 0,${height - r} V ${r} Q 0,0 ${r},0 Z`;
  page.drawSvgPath(path, { x, y: H - top, color: fill, borderColor: border, borderWidth: border ? 0.7 : 0 });
}
function rule(page: PDFPage, x: number, top: number, width: number, ink: RGB = C.border, thickness = 0.7): void {
  page.drawLine({ start: { x, y: H - top }, end: { x: x + width, y: H - top }, thickness, color: ink });
}
function background(page: PDFPage): void {
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.background });
  // Fixed decorative stars: the report is reproducible and does not need a remote asset.
  for (let i = 0; i < 115; i++) {
    const x = ((i * 137.53 + 19) % (W - 12)) + 6;
    const y = ((i * 83.17 + 41) % (H - 16)) + 8;
    page.drawCircle({ x, y, size: i % 9 === 0 ? 0.65 : 0.3, color: C.dim, opacity: i % 9 === 0 ? 0.22 : 0.11 });
  }
}
function logo(page: PDFPage, x: number, top: number, bold: PDFFont): void {
  // Vector crescent and letter-spaced wordmark reproduce the application's identity.
  page.drawSvgPath('M -3.055,-13.662 A 14,14 0 1,1 -7.321,11.932 A 13,13 0 0,0 -3.055,-13.662 Z', { x: x + 14, y: H - top - 14, color: C.gold });
  let cursor = x + 40;
  for (const letter of 'LUNAVIA') {
    text(page, letter, cursor, top + 3, 17, bold);
    cursor += bold.widthOfTextAtSize(letter, 17) + 2.8;
  }
}
function footer(page: PDFPage, index: number, regular: PDFFont, bold: PDFFont): void {
  rule(page, M, 790, INNER);
  rule(page, M, 790, 44, C.gold, 1.4);
  rule(page, M + 46, 790, 28, C.cyan, 1.4);
  text(page, 'LUNAVIA', M, 802, 9, bold);
  text(page, 'INFORME DE COMPARACIÓN LUNAR', M + 61, 803, 7.5, regular, C.dim);
  rightText(page, `0${index} / 02`, W - M, 801, 9, bold, C.cyan);
}
function dateLabel(value: string): string {
  return new Intl.DateTimeFormat('es-EC', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
}
function hours(page: PDFPage, value: number, x: number, top: number, maxWidth: number, bold: PDFFont, regular: PDFFont, ink: RGB): void {
  const label = clean(formatHours(value));
  const size = Math.min(23, (maxWidth - 14) / bold.widthOfTextAtSize(label, 1));
  text(page, label, x, top, size, bold, ink);
  text(page, 'h', x + bold.widthOfTextAtSize(label, size) + 5, top + size - 11, 10.5, regular, C.muted);
}

/** Pure PDF builder, also usable without a DOM. Text, logo, charts and cards remain vector. */
export async function buildComparisonPdf(report: ComparisonReport, assets: PdfReportAssets = {}): Promise<Uint8Array> {
  const [a, b] = report.scenarios;
  const priority = COMPARISON_ROWS.find(row => row.priority === report.configuration.priority) ?? COMPARISON_ROWS[3];
  const result = compareMetric(priority, a.metrics, b.metrics);
  if (result.status === 'no-data') throw new Error('No hay resultados válidos para el informe.');

  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle('LUNAVIA | Comparación de regiones lunares');
  doc.setAuthor('LUNAVIA');
  doc.setSubject(`${a.site.name} / ${b.site.name} - ${priority.label}`);
  doc.setCreator('LUNAVIA');
  doc.setProducer('LUNAVIA / pdf-lib');
  doc.setCreationDate(new Date(report.exportedAt));
  doc.setModificationDate(new Date(report.exportedAt));
  doc.setLanguage('es-EC');
  const regular = await doc.embedFont(assets.regularFont ?? StandardFonts.Helvetica, { subset: true });
  const bold = await doc.embedFont(assets.boldFont ?? StandardFonts.HelveticaBold, { subset: true });
  const pages = [doc.addPage([W, H]), doc.addPage([W, H])];
  pages.forEach(background);
  const [cover, detail] = pages;

  if (assets.headerJpeg) {
    const image = await doc.embedJpg(assets.headerJpeg);
    cover.drawImage(image, { x: 0, y: H - 220, width: W, height: 220 });
    rightText(cover, 'Paisaje lunar ilustrativo', W - M, 200, 7.5, regular, C.muted);
  }
  logo(cover, M, 29, bold);
  rightText(cover, 'INFORME DE RESULTADOS', W - M, 36, 8, bold, C.muted);
  text(cover, 'VISIBILIDAD GEOMÉTRICA', M, 84, 9, bold, C.gold);
  text(cover, 'Informe de', M, 103, 29, bold);
  text(cover, 'comparación lunar', M, 137, 29, bold);
  text(cover, 'Dos regiones. Un mismo periodo y margen.', M, 180, 11, regular, C.muted);
  rule(cover, M, 220, INNER, C.border);
  rule(cover, M, 220, 60, C.gold, 2);
  rule(cover, M + 63, 220, 36, C.cyan, 2);

  const tileGap = 10;
  const tileW = (INNER - tileGap * 2) / 3;
  for (let i = 0; i < 3; i++) box(cover, M + i * (tileW + tileGap), 238, tileW, 68, C.panel, C.border, 7);
  text(cover, 'PERIODO UTC', M + 12, 248, 8, bold, C.dim);
  text(cover, dateLabel(report.configuration.start), M + 12, 265, 11, bold);
  text(cover, `al ${dateLabel(report.configuration.end)}`, M + 12, 283, 10, regular, C.muted);
  const marginX = M + tileW + tileGap + 12;
  text(cover, 'MARGEN ANGULAR', marginX, 248, 8, bold, C.dim);
  text(cover, `${formatHours(report.configuration.marginDegrees)}°`, marginX, 261, 24, bold, C.gold);
  text(cover, HORIZON_LABELS[report.configuration.horizonMode ?? 'ideal'], marginX, 290, 8, regular, C.muted);
  const durationX = M + (tileW + tileGap) * 2 + 12;
  text(cover, 'DURACIÓN ANALIZADA', durationX, 248, 8, bold, C.dim);
  hours(cover, a.metrics.durationHours, durationX, 261, tileW - 24, bold, regular, C.cyan);
  text(cover, `Paso de ${report.configuration.stepMinutes} min`, durationX, 290, 8, regular, C.muted);

  const accent = result.status === 'b' ? C.cyan : result.status === 'a' ? C.gold : C.violet;
  box(cover, M, 324, INNER, 158, C.panelLight, accent, 9);
  text(cover, 'RESULTADO SEGÚN TU PRIORIDAD', M + 15, 337, 8, bold, C.dim);
  const criterion = priority.higherIsBetter ? (priority.key === 'jointVisibleHours' ? 'Más tiempo con Sol y Tierra a la vez' : `Más ${priority.label}`) : priority.label.replace(/^Mayor/, 'Menor');
  text(cover, criterion, M + 15, 352, 10.5, regular, C.muted);
  box(cover, W - M - 44, 337, 28, 28, C.panel, accent, 6);
  const mark = result.status === 'a' ? 'A' : result.status === 'b' ? 'B' : '=';
  text(cover, mark, W - M - 35, 342, 15, bold, accent);
  const headline = result.status === 'equal' ? 'Mismo resultado en esta prioridad' : advantageText(priority, result.difference);
  const afterHeadline = paragraph(cover, headline, M + 15, 374, INNER - 30, 20, bold, accent, 24);
  paragraph(cover, comparisonConclusion(priority, result, a.site.name, b.site.name), M + 15, afterHeadline + 8, INNER - 30, 10.5, regular, C.white, 15);

  const cardW = (INNER - 14) / 2;
  report.scenarios.forEach((scenario, index) => {
    const x = M + index * (cardW + 14);
    const top = 500;
    const ink = index === 0 ? C.gold : C.cyan;
    box(cover, x, top, cardW, 225, C.panel, C.border, 8);
    rule(cover, x + 15, top, cardW - 30, ink, 1.4);
    text(cover, `ESCENARIO ${index === 0 ? 'A' : 'B'}`, x + 15, top + 14, 8.5, bold, ink);
    paragraph(cover, scenario.site.name, x + 15, top + 33, cardW - 30, 17, bold, C.white, 20);
    text(cover, `${coordinate(scenario.site.latitude)}°, ${coordinate(scenario.site.longitude)}° E`, x + 15, top + 75, 9.5, regular, C.muted);
    text(cover, scenario.site.region, x + 15, top + 91, 8, regular, C.dim);
    rule(cover, x + 15, top + 109, cardW - 30);
    text(cover, 'Sol visible', x + 15, top + 121, 9, regular, C.muted);
    text(cover, 'Tierra visible', x + cardW / 2 + 7, top + 121, 9, regular, C.muted);
    hours(cover, scenario.metrics.sunVisibleHours, x + 15, top + 138, cardW / 2 - 24, bold, regular, C.gold);
    hours(cover, scenario.metrics.earthVisibleHours, x + cardW / 2 + 7, top + 138, cardW / 2 - 22, bold, regular, C.cyan);
    box(cover, x + 12, top + 177, cardW - 24, 35, C.panelLight, undefined, 5);
    text(cover, 'Sol y Tierra a la vez', x + 21, top + 187, 8.5, regular, C.muted);
    rightText(cover, `${formatHours(scenario.metrics.jointVisibleHours)} h`, x + cardW - 21, top + 184, 14, bold, C.violet);
  });
  text(cover, 'Consulta las fuentes y el alcance del cálculo en la página 2.', M, 744, 9, regular, C.muted);
  const timestamp = new Date(report.exportedAt).toISOString().slice(0, 16).replace('T', ' ');
  text(cover, `Generado: ${timestamp} UTC`, M, 762, 8, regular, C.dim);
  footer(cover, 1, regular, bold);

  logo(detail, M, 29, bold);
  rightText(detail, 'DATOS / COMPARACIÓN', W - M, 36, 8, bold, C.muted);
  text(detail, 'COMPARACIÓN EN CIFRAS', M, 82, 9, bold, C.gold);
  text(detail, 'Las dos regiones, frente a frente', M, 101, 23, bold);
  text(detail, 'Horas por región. Cada indicador usa la misma escala para A y B.', M, 134, 10, regular, C.muted);
  report.scenarios.forEach((scenario, index) => {
    const x = M + index * (cardW + 14);
    const ink = index === 0 ? C.gold : C.cyan;
    box(detail, x, 156, 20, 20, C.panel, ink, 5);
    text(detail, index === 0 ? 'A' : 'B', x + 6, 160, 10, bold, ink);
    text(detail, scenario.site.name, x + 28, 160, 10, regular, C.white);
  });

  COMPARISON_ROWS.forEach((row, index) => {
    const top = 194 + index * 94;
    const item = compareMetric(row, a.metrics, b.metrics);
    const selected = row.priority === report.configuration.priority;
    const ink = row.tone === 'solar' ? C.gold : row.tone === 'terrestrial' ? C.cyan : C.violet;
    box(detail, M, top, INNER, 86, selected ? C.panelLight : C.panel, selected ? ink : C.border, 7);
    text(detail, row.label, M + 14, top + 9, 10.5, bold, C.white);
    text(detail, row.higherIsBetter ? 'Más horas es mejor' : 'Menos horas es mejor', M + 14, top + 24, 8, regular, C.dim);
    if (selected) {
      box(detail, W - M - 79, top + 9, 65, 15, C.background, ink, 3);
      text(detail, 'PRIORIDAD', W - M - 70, top + 12, 7, bold, ink);
    }
    const barX = M + 34;
    const barW = INNER - 140;
    const maximum = Math.max(item.a, item.b);
    [item.a, item.b].forEach((value, side) => {
      const y = top + 41 + side * 16;
      const tone = side === 0 ? C.gold : C.cyan;
      text(detail, side === 0 ? 'A' : 'B', M + 14, y - 3, 8, bold, tone);
      box(detail, barX, y, barW, 6, C.track, undefined, 3);
      const width = maximum > 0 ? barW * value / maximum : 0;
      if (width > 0) box(detail, barX, y, width, 6, tone, undefined, 3);
      rightText(detail, `${formatHours(value)} h`, W - M - 14, y - 4, 9.5, bold, C.white);
    });
    const difference = item.status === 'equal' ? 'Sin diferencia entre regiones' : `${item.status.toUpperCase()}: ${formatHours(item.difference)} h ${row.higherIsBetter ? 'más' : 'menos'}`;
    text(detail, difference, M + 34, top + 72, 8, regular, item.status === 'equal' ? C.muted : C.green);
  });

  box(detail, M, 675, INNER, 101, C.panel, C.border, 7);
  text(detail, 'FUENTES Y ALCANCE', M + 13, 686, 8.5, bold, C.gold);
  text(detail, report.model, M + 13, 702, 9, bold, C.white);
  paragraph(detail, report.warning, M + 13, 715, INNER - 26, 8.5, regular, C.muted, 11);
  report.sources.slice(0, 3).forEach((source, index) => {
    text(detail, source, M + 13, 731 + 11 * index, 8.5, regular, C.cyan);
  });
  text(detail, 'Alcance exploratorio de visibilidad geométrica.', M + 13, 765, 8, regular, C.dim);
  footer(detail, 2, regular, bold);
  return doc.save();
}

let headerImage: Promise<Uint8Array | undefined> | undefined;
let reportFonts: Promise<{ regularFont: Uint8Array; boldFont: Uint8Array }> | undefined;
async function loadHeaderImage(): Promise<Uint8Array | undefined> {
  if (typeof document === 'undefined') return undefined;
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      const timer = setTimeout(() => { img.src = ''; reject(new Error('Imagen no disponible')); }, 4000);
      img.onload = () => { clearTimeout(timer); resolve(img); };
      img.onerror = () => { clearTimeout(timer); reject(new Error('Imagen no disponible')); };
      img.src = new URL('images/lunar/horizon-landscape.png', document.baseURI).href;
    });
    const canvas = document.createElement('canvas'); canvas.width = 1536; canvas.height = 568;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
    ctx.drawImage(image, (canvas.width - image.naturalWidth * scale) / 2, (canvas.height - image.naturalHeight * scale) / 2, image.naturalWidth * scale, image.naturalHeight * scale);
    ctx.fillStyle = 'rgba(4, 12, 24, 0.64)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const encoded = canvas.toDataURL('image/jpeg', 0.87).split(',')[1];
    return Uint8Array.from(atob(encoded), letter => letter.charCodeAt(0));
  } catch { return undefined; }
}

/** The report embeds local fonts; the decorative photograph is optional. */
export async function createComparisonPdf(report: ComparisonReport): Promise<Uint8Array> {
  headerImage ??= loadHeaderImage();
  reportFonts ??= (async () => {
    const load = async (file: string): Promise<Uint8Array> => {
      const response = await fetch(new URL(file, document.baseURI));
      if (!response.ok) throw new Error('No se pudo cargar la tipografía del informe.');
      return new Uint8Array(await response.arrayBuffer());
    };
    const [regularFont, boldFont] = await Promise.all([load('fonts/inter-report-regular.ttf'), load('fonts/inter-report-semibold.ttf')]);
    return { regularFont, boldFont };
  })().catch(error => { reportFonts = undefined; throw error; });
  const [headerJpeg, fonts] = await Promise.all([headerImage, reportFonts]);
  return buildComparisonPdf(report, { headerJpeg, ...fonts });
}
