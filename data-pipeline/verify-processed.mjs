/** Exact integration check: at least 10 matched records per site vs saved raw Horizons response. */
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHorizonsCsv, mergeBodies } from './horizons-parser.mjs';
import { verifyObserverHeader } from './horizons-observer.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sites = ['site01', 'site04'];
const evidence = { generatedAtUtc: new Date().toISOString(), validationType: 'integration parity with saved Horizons responses; NOT an independent astronomical validation', sites: {} };
for (const id of sites) {
  const processed = JSON.parse(await readFile(resolve(root, `data-pipeline/processed/${id}.json`), 'utf8'));
  const first = processed.metadata.coverageStart;
  const last = processed.metadata.coverageEnd;
  const stepMinutes = processed.metadata.stepMinutes;
  const sunRaw = await readFile(resolve(root, `data-pipeline/raw/${id}-sun.txt`), 'utf8');
  const earthRaw = await readFile(resolve(root, `data-pipeline/raw/${id}-earth.txt`), 'utf8');
  const observerChecks = processed.metadata.observerFrame ? {
    sun: verifyObserverHeader(sunRaw, processed.metadata, 10),
    earth: verifyObserverHeader(earthRaw, processed.metadata, 399),
  } : undefined;
  const sun = parseHorizonsCsv(sunRaw, { startIso: first, endIso: last, stepMinutes });
  const earth = parseHorizonsCsv(earthRaw, { startIso: first, endIso: last, stepMinutes });
  const expected = mergeBodies(sun, earth);
  if (expected.length !== processed.samples.length) throw new Error(`Diferencia de número de registros: ${id}`);
  const indexes = Array.from({length: 10}, (_, i) => Math.floor(i * (expected.length - 1) / 9));
  const rows = indexes.map((index) => {
    const original = expected[index];
    const converted = processed.samples[index];
    const equal = JSON.stringify(original) === JSON.stringify(converted);
    if (!equal) throw new Error(`Diferencia de datos: ${id}, fila ${index}`);
    return { index, time: converted.time, sunAzimuth: converted.sunAzimuth, sunElevation: converted.sunElevation, earthAzimuth: converted.earthAzimuth, earthElevation: converted.earthElevation, matchOriginal: true };
  });
  for (let i = 0; i < expected.length; i++) {
    if (JSON.stringify(expected[i]) !== JSON.stringify(processed.samples[i])) throw new Error(`Diferencia en fila ${i}, ${id}`);
  }
  evidence.sites[id] = { count: expected.length, observerChecks, verifiedRows: rows };
  console.log(`${id}: ${expected.length} registros idénticos; 10 filas registradas como evidencia`);
}
await writeFile(resolve(root, 'data-pipeline/processed/validation-evidence.json'), JSON.stringify(evidence, null, 2) + '\n');
console.log('Evidencia: data-pipeline/processed/validation-evidence.json');
