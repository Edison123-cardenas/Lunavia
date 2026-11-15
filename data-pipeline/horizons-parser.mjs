/** Strict parser for Horizons QUANTITIES='4' CSV observer tables. */
const MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };

export function parseUtcDate(field) {
  const match = field.trim().match(/^(?:A\.D\.\s*)?(\d{4})-([A-Z][a-z]{2})-(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/);
  if (!match || !MONTHS[match[2]]) throw new Error(`Fecha UTC de Horizons no reconocida: ${field}`);
  const [, y, mon, d, h, m, s = '00'] = match;
  const iso = `${y}-${String(MONTHS[mon]).padStart(2, '0')}-${d}T${h}:${m}:${s}.000Z`;
  if (!Number.isFinite(Date.parse(iso)) || new Date(iso).toISOString() !== iso) throw new Error(`Fecha inválida: ${field}`);
  return iso;
}

export function parseHorizonsCsv(text, { startIso, endIso, stepMinutes = 10 } = {}) {
  if (!text.includes('$$SOE') || !text.includes('$$EOE')) {
    throw new Error('La respuesta no contiene $$SOE y $$EOE. Comprueba errores de Horizons, coordenadas, target y límites.');
  }
  const body = text.split('$$SOE')[1].split('$$EOE')[0];
  const samples = [];
  for (const original of body.split(/\r?\n/)) {
    if (!original.trim()) continue;
    const fields = original.split(',').map((s) => s.trim());
    if (fields.length < 3) throw new Error(`Fila CSV inesperada: ${original}`);
    const time = parseUtcDate(fields[0]);
    // With QUANTITIES='4' the two final numeric fields must be azimuth/elevation;
    // optional leading fields contain the visibility flags, which are not numeric.
    const nonEmpty = fields.slice(1).filter(Boolean);
    if (nonEmpty.length < 2) throw new Error(`Falta azimut/elevación en: ${original}`);
    const last = nonEmpty.slice(-2);
    if (!last.every((s) => /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/.test(s))) {
      throw new Error(`Azimut/elevación no numéricos: ${original}`);
    }
    const [azimuth, elevation] = last.map(Number);
    if (!Number.isFinite(azimuth) || azimuth < 0 || azimuth > 360 ||
        !Number.isFinite(elevation) || elevation < -90 || elevation > 90) {
      throw new Error(`Ángulo fuera de rango en ${time}: ${azimuth}, ${elevation}`);
    }
    samples.push({ time, azimuth: azimuth === 360 ? 0 : azimuth, elevation });
  }
  if (samples.length < 2) throw new Error('Horizons no devolvió suficientes muestras.');
  const stepMs = stepMinutes * 60000;
  for (let i = 1; i < samples.length; i++) {
    if (Date.parse(samples[i].time) - Date.parse(samples[i-1].time) !== stepMs) {
      throw new Error(`Hueco o duplicado entre ${samples[i-1].time} y ${samples[i].time}`);
    }
  }
  if (startIso && samples[0].time !== startIso) throw new Error(`Inicio recibido ${samples[0].time}, esperado ${startIso}`);
  if (endIso && samples.at(-1).time !== endIso) throw new Error(`Fin recibido ${samples.at(-1).time}, esperado ${endIso}`);
  return samples;
}

export function mergeBodies(sun, earth) {
  if (sun.length !== earth.length) throw new Error('Sol y Tierra tienen tamaños diferentes.');
  return sun.map((s, i) => {
    const e = earth[i];
    if (s.time !== e.time) throw new Error(`No coincide la fecha de Sol/Tierra en ${i}.`);
    return { time: s.time, sunAzimuth: s.azimuth, sunElevation: s.elevation,
      earthAzimuth: e.azimuth, earthElevation: e.elevation };
  });
}
