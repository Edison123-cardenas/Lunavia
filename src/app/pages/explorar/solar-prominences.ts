import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Bucles de plasma 3D anclados a regiones de toda la fotosfera. */
export class SolarProminences {
  private readonly materials: THREE.ShaderMaterial[] = [];

  constructor(parent: THREE.Object3D, radius: number) {
    let seed = 93281;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const regions: THREE.Vector3[] = [];
    for (let i = 0; i < 18; i++) {
      const z = 1 - 2 * ((i + 0.5) / 18);
      const angle = i * 2.3999632297;
      const r = Math.sqrt(1 - z * z);
      regions.push(new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, z));
    }
    // Regiones adicionales cerca del limbo de la vista inicial; permanecen
    // fijas al Sol y pasan por delante/detrás cuando este gira.
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.13;
      regions.push(
        new THREE.Vector3(Math.cos(angle), Math.sin(angle), -0.24 * Math.cos(angle)).normalize(),
      );
    }

    const cores: THREE.BufferGeometry[] = [];
    const halos: THREE.BufferGeometry[] = [];
    regions.forEach((normal, region) => {
      const helper =
        Math.abs(normal.y) < 0.85 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const tangent = new THREE.Vector3().crossVectors(helper, normal).normalize();
      tangent.applyAxisAngle(normal, random() * Math.PI * 2);
      const side = new THREE.Vector3().crossVectors(normal, tangent).normalize();
      const span = radius * (0.14 + random() * 0.26);
      const lift = radius * (0.07 + random() * 0.19);
      const skew = (random() - 0.5) * 0.8;
      const phase = region * 1.618 + random() * 2;
      for (let strand = 0; strand < 4; strand++) {
        const glow = strand === 0;
        const points: THREE.Vector3[] = [];
        for (let j = 0; j <= 56; j++) {
          const t = j / 56;
          const arc = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.9);
          const lean = (t - 0.5) * span;
          const surfaceRadius = Math.sqrt(radius * radius - lean * lean);
          const ripple =
            arc * lift * (0.05 * Math.sin(t * 15 + phase) + 0.025 * Math.sin(t * 31 - phase));
          const height = lift * arc * (1 + skew * (t - 0.5)) + ripple;
          const curl =
            arc * (Math.sin(t * 5.5 + phase) * span * 0.1 + (strand - 1.5) * radius * 0.008);
          points.push(
            normal
              .clone()
              .multiplyScalar(surfaceRadius + height)
              .addScaledVector(tangent, lean + arc * skew * span * 0.15)
              .addScaledVector(side, curl),
          );
        }
        const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
        const width = radius * (glow ? 0.031 : strand === 1 ? 0.0065 : 0.0021);
        const geometry = this.makeTube(curve, side, width, lift, phase + strand * 0.45);
        (glow ? halos : cores).push(geometry);
      }
    });

    for (const [geometries, glow] of [
      [halos, true],
      [cores, false],
    ] as const) {
      const geometry = mergeGeometries(geometries);
      if (!geometry) throw new Error('No se pudo construir el plasma solar.');
      geometries.forEach((item) => item.dispose());
      geometry.computeBoundingSphere();
      // La cota también cubre la deformación del shader, no solo la posición inicial.
      if (geometry.boundingSphere) geometry.boundingSphere.radius += radius * 0.11;
      const material = this.createMaterial(glow);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = glow ? 'solar-plasma-glow' : 'solar-plasma-filaments';
      if (glow) mesh.userData['skipSolarBloom'] = true;
      else mesh.layers.enable(1);
      parent.add(mesh);
      this.materials.push(material);
    }
  }

  private createMaterial(glow: boolean): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uGlow: { value: glow ? 1 : 0 } },
      vertexShader: /* glsl */ `
        uniform float uTime;
        attribute vec3 aRadial;
        attribute vec3 aSide;
        attribute vec3 aMotion;
        varying vec2 vUv;
        varying float vPhase;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          float lift = aMotion.x;
          float phase = aMotion.y;
          float width = aMotion.z;
          vPhase = phase;
          float anchor = pow(max(0.0, sin(3.14159265 * uv.x)), 0.95);
          float breathing = sin(uTime * 0.90 + phase) * 0.13
                          + sin(uTime * 1.70 + phase * 1.3) * 0.065;
          float wave = sin(uv.x * 15.0 - uTime * 2.3 + phase) * 0.025;
          vec3 p = position + aRadial * (anchor * lift * (breathing + wave));
          p += aSide * (anchor * lift * 0.07 * sin(uTime * 0.8 + uv.x * 4.8 + phase));
          p += normal * (anchor * width * 0.14 * sin(uv.x * 40.0 - uTime * 4.6 + phase));
          vec4 viewPosition = modelViewMatrix * vec4(p, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-viewPosition.xyz);
          gl_Position = projectionMatrix * viewPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uGlow;
        varying vec2 vUv;
        varying float vPhase;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          float flow = 0.5 + 0.5 * sin(vUv.x * 38.0 - uTime * 5.6 + vPhase);
          float fine = 0.5 + 0.5 * sin(vUv.x * 79.0 + uTime * 2.1 + vPhase * 1.7);
          float energy = clamp(0.16 + flow * 0.66 + fine * 0.17, 0.0, 1.0);
          float roots = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.91, 1.0, vUv.x));
          float facing = abs(dot(normalize(vNormalView), normalize(vViewDir)));
          float softEdge = pow(smoothstep(0.0, 0.86, facing), mix(0.75, 1.7, uGlow));
          float alpha = roots * softEdge * (0.12 + energy * energy * 0.88) * mix(0.38, 0.085, uGlow);
          vec3 color = mix(vec3(0.80, 0.10, 0.003), vec3(2.3, 0.72, 0.028), energy);
          gl_FragColor = vec4(color, alpha);
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
  }

  private makeTube(
    curve: THREE.CatmullRomCurve3,
    side: THREE.Vector3,
    baseWidth: number,
    lift: number,
    phase: number,
  ): THREE.BufferGeometry {
    const segments = 72;
    const radialSegments = 7;
    const frames = curve.computeFrenetFrames(segments, false);
    const positions: number[] = [],
      normals: number[] = [],
      uvs: number[] = [];
    const radial: number[] = [],
      sides: number[] = [],
      motion: number[] = [],
      indices: number[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const center = curve.getPointAt(t);
      const outward = center.clone().normalize();
      const taper = 0.08 + 0.92 * Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.7);
      const width = baseWidth * taper * (0.9 + 0.1 * Math.sin(t * 47 + phase));
      for (let j = 0; j <= radialSegments; j++) {
        const a = (j / radialSegments) * Math.PI * 2;
        const normal = frames.normals[i]
          .clone()
          .multiplyScalar(Math.cos(a))
          .addScaledVector(frames.binormals[i], Math.sin(a))
          .normalize();
        const p = center.clone().addScaledVector(normal, width);
        positions.push(p.x, p.y, p.z);
        normals.push(normal.x, normal.y, normal.z);
        uvs.push(t, j / radialSegments);
        radial.push(outward.x, outward.y, outward.z);
        sides.push(side.x, side.y, side.z);
        motion.push(lift, phase, baseWidth);
        if (i < segments && j < radialSegments) {
          const a0 = i * (radialSegments + 1) + j;
          const b = (i + 1) * (radialSegments + 1) + j;
          indices.push(a0, b, a0 + 1, b, b + 1, a0 + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(indices);
    for (const [name, array, size] of [
      ['position', positions, 3],
      ['normal', normals, 3],
      ['uv', uvs, 2],
      ['aRadial', radial, 3],
      ['aSide', sides, 3],
      ['aMotion', motion, 3],
    ] as const)
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(array, size));
    return geometry;
  }

  update(seconds: number): void {
    this.materials.forEach((material) => {
      material.uniforms['uTime'].value = seconds;
    });
  }
}
