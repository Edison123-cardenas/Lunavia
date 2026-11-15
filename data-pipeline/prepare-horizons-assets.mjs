import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { observerFromProfile, verifyObserverHeader } from './horizons-observer.mjs';
import { mergeBodies, parseHorizonsCsv } from './horizons-parser.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = resolve(root, 'public/data/horizons');
const assets = [];

for (const id of ['site01', 'site04']) {
  const relative = (path) => resolve(root, path);
  const profile = JSON.parse(await readFile(relative(`terrain/profiles/${id}.json`), 'utf8'));
  const observer = observerFromProfile(profile, id, true);
  const { metadata, samples } = JSON.parse(await readFile(relative(`data-pipeline/processed/${id}.json`), 'utf8'));
  if (Object.entries(observer).some(([key, value]) => metadata?.[key] !== value)) {
    throw new Error(`El observador de las efemérides difiere del perfil LOLA para ${id}`);
  }
  const { coverageStart: startIso, coverageEnd: endIso, stepMinutes } = metadata;
  if (!Number.isInteger(stepMinutes) || stepMinutes <= 0 || !startIso || !endIso) {
    throw new Error(`Cobertura inválida para ${id}`);
  }
  const bodies = [];
  for (const [body, target] of [['sun', 10], ['earth', 399]]) {
    const raw = await readFile(relative(`data-pipeline/raw/${id}-${body}.txt`), 'utf8');
    verifyObserverHeader(raw, observer, target);
    bodies.push(parseHorizonsCsv(raw, { startIso, endIso, stepMinutes }));
  }
  if (JSON.stringify(mergeBodies(...bodies)) !== JSON.stringify(samples)) {
    throw new Error(`La serie procesada no coincide con las respuestas de Horizons para ${id}`);
  }
  assets.push({ id, metadata, samples, terrainHorizon: profile });
}
const keys = ['coverageStart', 'coverageEnd', 'stepMinutes'];
if (keys.some((key) => assets[0].metadata[key] !== assets[1].metadata[key])) {
  throw new Error('Los dos sitios deben publicar el mismo periodo y paso temporal.');
}

// Stage both verified payloads before replacing the live copies.
await mkdir(outputDir, { recursive: true });
for (const { id, ...asset } of assets) {
  await writeFile(resolve(outputDir, id + '.json.tmp'), JSON.stringify(asset, null, 2) + '\n');
}
for (const { id, samples } of assets) {
  await rename(resolve(outputDir, id + '.json.tmp'), resolve(outputDir, id + '.json'));
  console.log(`${id}: ${samples.length} efemérides y 360 azimuts LOLA publicados`);
}
