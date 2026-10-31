import * as THREE from 'three';

/**
 * Corona ilustrativa integrada a través de un volumen esférico.
 * La densidad vive en coordenadas del Sol: conserva profundidad al orbitar
 * la cámara. Se extingue antes de alcanzar la malla que limita el volumen.
 */
export class SolarCorona {
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly cameraLocal = new THREE.Vector3();
  private readonly viewportSize = new THREE.Vector2();

  constructor(parent: THREE.Object3D, radius: number) {
    const outerRadius = 1.72;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRadius: { value: radius },
        uOuterRadius: { value: outerRadius },
        uCameraLocal: { value: this.cameraLocal },
        uStepCount: { value: 24 },
      },
      vertexShader: /* glsl */ `
        uniform float uRadius;
        varying vec3 vLocalPosition;
        void main() {
          vLocalPosition = position / uRadius;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uTime;
        uniform float uOuterRadius;
        uniform vec3 uCameraLocal;
        uniform int uStepCount;
        varying vec3 vLocalPosition;

        float hash(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }
        float noise(vec3 p) {
          vec3 cell = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(cell), hash(cell + vec3(1, 0, 0)), f.x),
                mix(hash(cell + vec3(0, 1, 0)), hash(cell + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(hash(cell + vec3(0, 0, 1)), hash(cell + vec3(1, 0, 1)), f.x),
                mix(hash(cell + vec3(0, 1, 1)), hash(cell + vec3(1, 1, 1)), f.x), f.y), f.z);
        }
        float field(vec3 p) {
          return noise(p) * 0.67 + noise(p * 2.03 + vec3(8.7, 2.1, 5.4)) * 0.33;
        }
        vec2 sphereIntersection(vec3 origin, vec3 ray, float radius) {
          float b = dot(origin, ray);
          float h = b * b - dot(origin, origin) + radius * radius;
          if (h < 0.0) return vec2(1.0, -1.0);
          h = sqrt(h);
          return vec2(-b - h, -b + h);
        }
        vec2 plasma(vec3 p) {
          float r = length(p);
          if (r <= 1.0 || r >= 1.65) return vec2(0.0);
          float altitude = r - 1.0;
          vec3 direction = p / r;
          vec3 drift = vec3(uTime * 0.065, -uTime * 0.09, uTime * 0.04);
          vec3 curl = cross(direction, vec3(0.2, 0.9, 0.4)) * altitude
                    * (0.32 + 0.18 * sin(altitude * 7.0 - uTime * 0.5 + direction.z * 5.0));
          float magnetic = field((direction + curl) * 10.5 + drift);
          float streamer = pow(smoothstep(0.35, 0.76, magnetic), 2.6);
          // Advección radial: la estructura se desplaza hacia fuera y cambia
          // de forma, en lugar de limitarse a variar su brillo.
          float flow = noise(direction * 24.0 + vec3(
            altitude * 9.0 - uTime * 0.85,
            altitude * 4.0 + uTime * 0.12,
            -uTime * 0.20
          ));
          float tongue = 1.0 - smoothstep(1.10 + streamer * 0.35, 1.27 + streamer * 0.35, r);
          float fringe = 0.14 * exp(-altitude * 14.0);
          float rays = streamer * (0.25 + flow * 0.95) * exp(-altitude * 3.8) * tongue * 1.25;
          // Margen vacío entre el último plasma y el límite esférico 1.72.
          float edge = 1.0 - smoothstep(1.43, 1.65, r);
          float density = (fringe + rays) * edge * smoothstep(1.0, 1.025, r);
          return vec2(density, clamp(0.70 - altitude + flow * 0.40, 0.0, 1.0));
        }
        void main() {
          vec3 ray = normalize(vLocalPosition - uCameraLocal);
          vec2 bounds = sphereIntersection(uCameraLocal, ray, uOuterRadius);
          float start = max(bounds.x, 0.0);
          float end = bounds.y;
          vec2 photosphere = sphereIntersection(uCameraLocal, ray, 1.0);
          if (photosphere.x > 0.0 && photosphere.y > photosphere.x) end = min(end, photosphere.x);
          if (end <= start) discard;

          float stepLength = (end - start) / float(uStepCount);
          float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float distanceAlongRay = start + (0.2 + jitter * 0.6) * stepLength;
          vec3 radiance = vec3(0.0);
          float transmission = 1.0;
          for (int i = 0; i < 24; i++) {
            if (i >= uStepCount) break;
            vec2 sampleValue = plasma(uCameraLocal + ray * distanceAlongRay);
            float opacity = 1.0 - exp(-sampleValue.x * stepLength * 1.4);
            vec3 color = mix(vec3(1.10, 0.11, 0.003), vec3(1.85, 0.66, 0.028), sampleValue.y);
            radiance += transmission * opacity * color;
            transmission *= 1.0 - opacity;
            distanceAlongRay += stepLength;
          }
          float opacity = 1.0 - transmission;
          if (opacity < 0.001) discard;
          gl_FragColor = vec4(radiance, opacity);
          #include <colorspace_fragment>
        }
      `,
      side: THREE.BackSide,
      transparent: true,
      premultipliedAlpha: true,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(radius * outerRadius, 64, 48), material);
    this.mesh.name = 'solar-corona-volume';
    // La emisión ya está integrada; evitar repetir el raymarch en el bloom.
    this.mesh.userData['skipSolarBloom'] = true;
    this.mesh.onBeforeRender = (renderer, _scene, camera) => {
      camera.getWorldPosition(this.cameraLocal);
      this.mesh.worldToLocal(this.cameraLocal).divideScalar(radius);
      renderer.getSize(this.viewportSize);
      material.uniforms['uStepCount'].value = this.viewportSize.x < 700 ? 18 : 24;
    };
    parent.add(this.mesh);
  }

  update(seconds: number): void {
    this.mesh.material.uniforms['uTime'].value = seconds;
  }
}
