import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { parseHorizonsCsv, mergeBodies } from './horizons-parser.mjs';
import { observerFromProfile, verifyObserverHeader } from './horizons-observer.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const apiUrl = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const sites = { site01: 'Connecting Ridge', site04: 'Shackleton Rim' };
const bodies = { sun: '10', earth: '399' };
const stepMinutes = 10;
const { values } = parseArgs({
  options: {
    site: { type: 'string' },
    start: { type: 'string' },
    end: { type: 'string' },
    output: { type: 'string' },
    profiles: { type: 'string' },
  },
});
const start = values.start ?? '2026-11-14';
const end = values.end ?? '2026-12-14';
const startIso = dateAtMidnight(start);
const endIso = dateAtMidnight(end);
const output = resolve(root, values.output ?? 'data-pipeline');
const profiles = resolve(root, values.profiles ?? 'terrain/profiles');

if (values.site && !Object.hasOwn(sites, values.site)) throw new Error('Sitio inválido. Usa site01 o site04.');
if (startIso >= endIso) throw new Error('El inicio debe ser anterior al fin.');
if ((values.site || values.start || values.end) && output === resolve(root, 'data-pipeline')) {
  throw new Error('Indica --output para guardar una consulta parcial fuera de data-pipeline/raw y processed.');
}

function dateAtMidnight(value) {
  const date = new Date(value + 'T00:00:00.000Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`Fecha inválida: ${value}. Usa AAAA-MM-DD.`);
  }
  return date.toISOString();
}

function createParams(observer, target) {
  const { longitudeEastDegrees, latitudeDegrees, observerAltitudeKmAboveReference } = observer;
  return {
    format: 'text', COMMAND: `'${target}'`, OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'OBSERVER'", CENTER: "'coord@301'", COORD_TYPE: "'GEODETIC'",
    SITE_COORD: `'${longitudeEastDegrees},${latitudeDegrees},${observerAltitudeKmAboveReference}'`,
    START_TIME: `'${start} 00:00'`, STOP_TIME: `'${end} 00:00'`, STEP_SIZE: `'${stepMinutes} min'`,
    QUANTITIES: "'4'", CSV_FORMAT: "'YES'", TIME_TYPE: "'UT'", TIME_ZONE: "'+00:00'",
    TIME_DIGITS: "'SECONDS'", ANG_FORMAT: "'DEG'", APPARENT: "'AIRLESS'",
    ELEV_CUT: "'-90'", SKIP_DAYLT: "'NO'", CAL_FORMAT: "'CAL'",
  };
}

async function fetchBody(observer, body, target) {
  const params = createParams(observer, target);
  const url = apiUrl + '?' + new URLSearchParams(params);
  const response = await fetch(url, {
    headers: { 'User-Agent': 'LUNAVIA-research-data/1.0' },
    signal: AbortSignal.timeout(60_000),
  });
  const name = observer.siteId + '-' + body;
  if (!response.ok) throw new Error(`Horizons HTTP ${response.status}: ${name}`);
  const text = await response.text();
  const header = verifyObserverHeader(text, observer, target);
  const samples = parseHorizonsCsv(text, { startIso, endIso, stepMinutes });
  console.log(`${name}: ${samples.length} observaciones · ${header.altitudeKm} km (${header.poleEquator})`);
  return {
    name, text, samples,
    request: { url, params, downloadedAtUtc: new Date().toISOString(), target, observer, header },
  };
}

const siteIds = values.site ? [values.site] : Object.keys(sites);
const input = await Promise.all(siteIds.map(async (siteId) => {
  const profile = JSON.parse(await readFile(resolve(profiles, siteId + '.json'), 'utf8'));
  return observerFromProfile(profile, siteId, output === resolve(root, 'data-pipeline'));
}));
const downloads = [];
for (const observer of input) {
  const sun = await fetchBody(observer, 'sun', bodies.sun);
  const earth = await fetchBody(observer, 'earth', bodies.earth);
  const samples = mergeBodies(sun.samples, earth.samples);
  const expected = (Date.parse(endIso) - Date.parse(startIso)) / (60_000 * stepMinutes) + 1;
  if (samples.length !== expected) throw new Error(`Cobertura incompleta en ${observer.siteId}`);
  downloads.push({
    raw: [sun, earth],
    processed: {
      metadata: {
        ...observer,
        siteName: sites[observer.siteId],
        source: 'NASA/JPL Horizons · Sun (10) and Earth (399) apparent azimuth and elevation',
        sourceUrl: 'https://ssd.jpl.nasa.gov/horizons/',
        timeScale: 'UT (rendered as UTC Z)',
        angularUnits: 'degrees',
        stepMinutes,
        coverageStart: startIso,
        coverageEnd: endIso,
        intervalInterpretation: 'Half-open [start,end); last sample is interval end',
        derivedFromRawFiles: [sun.name + '.txt', earth.name + '.txt'],
      },
      samples,
    },
  });
}

// Retain the previous saved series if the network or a response fails validation.
const rawDir = resolve(output, 'raw');
const processedDir = resolve(output, 'processed');
await mkdir(rawDir, { recursive: true });
await mkdir(processedDir, { recursive: true });
for (const { raw, processed } of downloads) {
  for (const { name, text, request } of raw) {
    await writeFile(resolve(rawDir, name + '.txt'), text, 'utf8');
    await writeFile(resolve(rawDir, name + '.request.json'), JSON.stringify(request, null, 2) + '\n');
  }
  await writeFile(resolve(processedDir, processed.metadata.siteId + '.json'), JSON.stringify(processed, null, 2) + '\n');
}
console.log('Series guardadas en ' + output);
