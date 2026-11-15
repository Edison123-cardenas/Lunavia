import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHorizonsCsv, mergeBodies } from './horizons-parser.mjs';
const example = `Educational fixture: NOT a Horizons observation\n$$SOE\n2026-Nov-14 00:00, , 180.0, -0.5,\n2026-Nov-14 00:10, , 181.0, 0.5,\n$$EOE\n`;
test('Parsear CSV estricto con fechas UTC', () => {
 const x = parseHorizonsCsv(example, { startIso: '2026-11-14T00:00:00.000Z', endIso: '2026-11-14T00:10:00.000Z', stepMinutes: 10 });
 assert.equal(x.length, 2); assert.equal(x[1].elevation, .5);
});
test('Rechazar lagunas', () => assert.throws(() => parseHorizonsCsv(example.replace('00:10','00:20')), /Hueco/));
test('Rechazar respuesta con error de API', () => assert.throws(() => parseHorizonsCsv('error de Horizons'), /\$\$SOE/));
test('Rechazar datos inválidos', () => assert.throws(() => parseHorizonsCsv(example.replace('181.0','400.0')), /fuera de rango/));
test('Rechazar fechas no coincidentes al unir cuerpos', () => assert.throws(() => mergeBodies([{time:'a',azimuth:0,elevation:0}], [{time:'b',azimuth:0,elevation:0}]), /No coincide/));
