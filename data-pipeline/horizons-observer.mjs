export const LUNAR_FRAME = 'MOON_ME / DE421';
const LUNAR_RADIUS_M = 1_737_400;
const AZIMUTH_CONVENTION = 'degrees clockwise from local north';

export function observerFromProfile(profile, siteId, requireValidated = false) {
  if (
    !profile ||
    profile.siteId !== siteId ||
    profile.frame !== LUNAR_FRAME ||
    profile.lunarRadiusM !== LUNAR_RADIUS_M ||
    profile.azimuthConvention !== AZIMUTH_CONVENTION ||
    !Number.isFinite(profile.latitudeDeg) ||
    profile.latitudeDeg <= -90 || profile.latitudeDeg >= 90 ||
    !Number.isFinite(profile.longitudeEastDeg) ||
    profile.longitudeEastDeg < 0 || profile.longitudeEastDeg >= 360 ||
    !Number.isFinite(profile.observerHeightAboveGroundM) ||
    profile.observerHeightAboveGroundM < 0 ||
    !Number.isFinite(profile.observerHeightAboveReferenceM) ||
    !Number.isFinite(profile.stepM) ||
    !Number.isFinite(profile.reachM) ||
    profile.stepM <= 0 || profile.reachM <= profile.stepM ||
    !Array.isArray(profile.elevationDeg) ||
    profile.elevationDeg.length !== 360 ||
    !profile.elevationDeg.every((angle) => Number.isFinite(angle) && Math.abs(angle) <= 90) ||
    (requireValidated && (
      profile.validated !== true ||
      profile.verification?.checkedDirections !== 360 ||
      !Array.isArray(profile.verification.qgisControlAzimuths) ||
      ![0, 90, 180, 270].every((azimuth) => profile.verification.qgisControlAzimuths.includes(azimuth))
    ))
  ) {
    throw new Error(`Perfil LOLA inválido o pendiente de verificación para ${siteId}`);
  }
  return {
    siteId,
    latitudeDegrees: profile.latitudeDeg,
    longitudeEastDegrees: profile.longitudeEastDeg,
    observerFrame: profile.frame,
    observerLunarRadiusM: profile.lunarRadiusM,
    observerAltitudeKmAboveReference: profile.observerHeightAboveReferenceM / 1000,
  };
}

/** The response prints the altitude rounded to six significant digits. */
export function verifyObserverHeader(raw, observer, target) {
  const header = raw.split('$$SOE', 1)[0];
  const coords = header.match(/^Center geodetic\s*:\s*([^\s,]+),\s*([^\s,]+),\s*([^\s,]+)/m);
  const radii = header.match(/^Center radii\s*:\s*([^\s,]+),\s*([^\s,]+),\s*([^\s,]+)\s+km/m);
  const [longitude, latitude, altitude] = coords?.slice(1).map(Number) ?? [];
  const frame = header.match(/^Center pole\/equ\s*:\s*(MEAN_ME|MOON_ME)\b[^\n]*East-longitude positive/m);
  const body = header.match(/^Target body name:\s*[^\r\n]*?\((\d+)\)/m)?.[1];
  if (
    !coords || !radii || !frame ||
    !/^Center body name:\s*Moon \(301\)/m.test(header) ||
    body !== String(target) ||
    !radii.slice(1).every((radius) => Number(radius) * 1000 === observer.observerLunarRadiusM) ||
    ![longitude, latitude, altitude].every(Number.isFinite) ||
    Math.abs(longitude - observer.longitudeEastDegrees) > 1e-6 ||
    Math.abs(latitude - observer.latitudeDegrees) > 1e-6 ||
    Math.abs(altitude - observer.observerAltitudeKmAboveReference) > 0.00001
  ) {
    throw new Error(`Horizons devolvió un observador o cuerpo incompatible con el perfil de ${observer.siteId}`);
  }
  return { poleEquator: frame[1], longitude, latitude, altitudeKm: altitude };
}
