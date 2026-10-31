import * as THREE from 'three';

// Escala ilustrativa. La composición se calcula sobre el área del canvas,
// no sobre una resolución de monitor concreta.
export const BODY_RADII = { sun: 6.1, earth: 2.2, moon: 0.48 } as const;
export const CAMERA_FOV = 18;

export function createSceneLayout(aspect: number) {
  const portrait = aspect < 1.15;
  const height = portrait ? 18 : 14;
  const width = height * aspect;
  const sun = new THREE.Vector3(-width * 0.27 - BODY_RADII.sun * 0.99, portrait ? -4.2 : -2.0, 0);
  const earth = new THREE.Vector3(width * 0.1, portrait ? -1.1 : -0.25, 0);
  // Conservar la separación también en ventanas muy estrechas y altas.
  sun.x = Math.min(sun.x, earth.x - BODY_RADII.sun - BODY_RADII.earth - 0.8);
  const earthAxis = earth.clone().sub(sun);
  const earthDirection = earthAxis.clone().normalize();
  const inclination = THREE.MathUtils.degToRad(75);
  const earthMinorRadius = Math.max(12.4, Math.min(14, earthAxis.length() * 0.72));

  // Dos ejes ortogonales de un plano 3D. El eje menor real también
  // queda fuera del Sol; la inclinación aplana solamente su proyección.
  const earthMinorAxis = new THREE.Vector3(
    -earthDirection.y * Math.cos(inclination),
    earthDirection.x * Math.cos(inclination),
    Math.sin(inclination),
  ).multiplyScalar(earthMinorRadius);

  return {
    sun,
    earthAxis,
    earthMinorAxis,
    cameraDistance: height / (2 * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2))),
    moonRadiusX: Math.max(3.5, width * 0.27),
    moonRadiusY: 3.3,
    moonTilt: THREE.MathUtils.degToRad(portrait ? 40 : 70),
    moonInitialAngle: portrait ? -0.95 : -0.06,
  };
}

export function pointOnMoonOrbit(
  angle: number,
  layout: ReturnType<typeof createSceneLayout>,
  target = new THREE.Vector3(),
): THREE.Vector3 {
  return target.set(
    Math.cos(angle) * layout.moonRadiusX,
    Math.sin(angle) * layout.moonRadiusY * Math.cos(layout.moonTilt),
    Math.sin(angle) * layout.moonRadiusY * Math.sin(layout.moonTilt),
  );
}
