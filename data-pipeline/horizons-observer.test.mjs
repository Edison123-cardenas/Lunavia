import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { observerFromProfile, verifyObserverHeader } from './horizons-observer.mjs';

const profile = {
  siteId: 'site01',
  latitudeDeg: -89.46,
  longitudeEastDeg: 222.13,
  frame: 'MOON_ME / DE421',
  lunarRadiusM: 1737400,
  observerHeightAboveGroundM: 1,
  observerHeightAboveReferenceM: 1937.7334179849172,
  azimuthConvention: 'degrees clockwise from local north',
  reachM: 120000,
  stepM: 2.5,
  validated: true,
  verification: { checkedDirections: 360, qgisControlAzimuths: [0, 76, 90, 180, 270] },
  elevationDeg: Array(360).fill(0),
};
const observer = observerFromProfile(profile, 'site01', true);
const header = [
  'Target body name: Sun (10)          {source: DE441}',
  'Center body name: Moon (301)',
  'Center geodetic : 222.13, -89.46, 1.93773 {E-lon(deg),Lat(deg),Alt(km)}',
  'Center pole/equ : MEAN_ME (high precision) {East-longitude positive}',
  'Center radii    : 1737.4, 1737.4, 1737.4 km',
  '$$SOE',
].join('\n');

test('Convierte la altitud del perfil y admite el redondeo de la cabecera', () => {
  assert.equal(observer.observerAltitudeKmAboveReference, profile.observerHeightAboveReferenceM / 1000);
  assert.equal(verifyObserverHeader(header, observer, 10).altitudeKm, 1.93773);
});

test('Rechaza un observador, cuerpo, marco o radio incompatibles', () => {
  assert.throws(() => verifyObserverHeader(header, observer, 399));
  assert.throws(() => verifyObserverHeader(header.replace('1.93773', '0.0'), observer, 10));
  assert.throws(() => verifyObserverHeader(header.replace('MEAN_ME', 'IAU_MOON'), observer, 10));
  assert.throws(() => verifyObserverHeader(header.replaceAll('1737.4', '1738.0'), observer, 10));
});

test('La publicación exige un perfil comprobado en los 360 azimuts', () => {
  assert.throws(() => observerFromProfile({ ...profile, validated: false }, 'site01', true));
  assert.throws(() => observerFromProfile({ ...profile, verification: undefined }, 'site01', true));
  assert.throws(() => observerFromProfile({ ...profile, elevationDeg: [0] }, 'site01', true));
});
