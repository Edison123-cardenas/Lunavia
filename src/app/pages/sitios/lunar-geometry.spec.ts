import * as THREE from 'three';
import { LUNAR_SITES } from '../../core/lunar-sites';
import { fitLunarDistance, lunarPosition } from './lunar-geometry';

describe('Globo de selección lunar', () => {
  it('sitúa los polos y el meridiano 0 en los ejes de la textura', () => {
    expect(lunarPosition(0, 0).distanceTo(new THREE.Vector3(1, 0, 0))).toBeLessThan(1e-10);
    for (const longitude of [-180, 0, 95, 225, 360]) {
      expect(lunarPosition(-90, longitude).distanceTo(new THREE.Vector3(0, -1, 0))).toBeLessThan(
        1e-10,
      );
    }
  });

  it('conserva la proximidad geográfica real de las dos regiones polares', () => {
    const [a, b] = LUNAR_SITES.map((site) => lunarPosition(site.latitude, site.longitude));
    const separation = THREE.MathUtils.radToDeg(a.angleTo(b));
    expect(separation).toBeGreaterThan(0.3);
    expect(separation).toBeLessThan(0.36);
  });

  it('mantiene toda la esfera dentro del canvas incluso con el zoom máximo', () => {
    for (const aspect of [0.3, 0.5, 0.74, 1, 1.3, 1.9, 2.7]) {
      const camera = new THREE.PerspectiveCamera(34, aspect, 0.01, 400);
      camera.position.copy(lunarPosition(-56, 225, fitLunarDistance(aspect) * 0.94));
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld(true);
      for (let latitude = -90; latitude <= 90; latitude += 10) {
        for (let longitude = 0; longitude < 360; longitude += 10) {
          const p = lunarPosition(latitude, longitude, 1.011).project(camera);
          expect(Math.abs(p.x)).toBeLessThan(0.99);
          expect(Math.abs(p.y)).toBeLessThan(0.99);
        }
      }
    }
  });
});
