import * as THREE from 'three';

/** Ejes de SphereGeometry para un mapa equirectangular centrado en 0° E. */
export function lunarPosition(latitude: number, longitude: number, radius = 1): THREE.Vector3 {
  const lat = THREE.MathUtils.degToRad(latitude);
  const lon = THREE.MathUtils.degToRad(longitude);
  return new THREE.Vector3(
    Math.cos(lat) * Math.cos(lon),
    Math.sin(lat),
    -Math.cos(lat) * Math.sin(lon),
  ).multiplyScalar(radius);
}

/** Distancia con margen para que el globo quepa por ambos ejes de la ventana. */
export function fitLunarDistance(aspect: number, fieldOfView = 34): number {
  return (
    (1.025 /
      Math.sin(THREE.MathUtils.degToRad(fieldOfView / 2)) /
      Math.min(1, Math.max(0.01, aspect))) *
    1.12
  );
}
