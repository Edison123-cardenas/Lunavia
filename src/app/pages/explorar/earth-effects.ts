import * as THREE from 'three';

const TAU = Math.PI * 2;
const EARTH_ROTATION_SECONDS = 18;
const CLOUD_ROTATION_SECONDS = 14;

/**
 * Vista educativa de la Tierra: superficie día/noche, nubes y atmósfera.
 * El shader utiliza la dirección ilustrativa Sol -> Tierra de la escena.
 * No representa un cálculo de iluminación validado por NASA.
 */
export class EarthEffects {
  readonly surface: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  readonly cloudShell: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  readonly atmosphere: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;

  private readonly sunDirection = new THREE.Vector3(-1, 0, 0);
  private readonly tempDirection = new THREE.Vector3();

  constructor(
    parent: THREE.Group,
    radius: number,
    dayMap: THREE.Texture,
    nightMap: THREE.Texture,
    cloudsMap: THREE.Texture,
  ) {
    // Estas son imágenes de color, no mapas de normales.
    for (const texture of [dayMap, nightMap, cloudsMap]) {
      texture.colorSpace = THREE.SRGBColorSpace;
    }

    const vertexShader = /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPosition;
      void main() {
        vUv = uv;
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `;

    const sharedUniform = { value: this.sunDirection };

    // Superficie: día iluminado, noche con luces urbanas.
    const surfaceMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uDayMap: { value: dayMap },
        uNightMap: { value: nightMap },
        uSunDirection: sharedUniform,
      },
      vertexShader,
      fragmentShader: /* glsl */ `
        uniform sampler2D uDayMap;
        uniform sampler2D uNightMap;
        uniform vec3 uSunDirection;
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPosition;
        void main() {
          vec3 normal = normalize(vWorldNormal);
          vec3 towardCamera = normalize(cameraPosition - vWorldPosition);
          float towardSun = dot(normal, normalize(uSunDirection));
          float dayWeight = smoothstep(-0.16, 0.28, towardSun);

          vec3 day = texture2D(uDayMap, vUv).rgb;
          vec3 cities = texture2D(uNightMap, vUv).rgb;

          // La iluminación de relleno en la noche es intencionalmente artística.
          vec3 nightColor = day * 0.025 + cities * 1.60;
          vec3 dayColor = day * (0.85 + 0.65 * max(towardSun, 0.0));
          vec3 color = mix(nightColor, dayColor, dayWeight);

          float rim = pow(1.0 - max(dot(normal, towardCamera), 0.0), 3.8);
          color += vec3(0.018, 0.07, 0.18) * rim * 0.32;

          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.surface = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 72), surfaceMaterial);
    this.surface.rotation.y = -0.65;
    parent.add(this.surface);

    // Capa independiente que gira lentamente sobre los continentes.
    const cloudMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uCloudMap: { value: cloudsMap },
        uSunDirection: sharedUniform,
      },
      vertexShader,
      fragmentShader: /* glsl */ `
        uniform sampler2D uCloudMap;
        uniform vec3 uSunDirection;
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPosition;
        void main() {
          vec3 normal = normalize(vWorldNormal);
          float sunlight = dot(normal, normalize(uSunDirection));
          float day = smoothstep(-0.20, 0.22, sunlight);
          vec4 cloud = texture2D(uCloudMap, vUv);
          // Las nubes nocturnas no deben ocultar las luces de las ciudades.
          float alpha = cloud.a * mix(0.025, 0.38, day);
          vec3 color = mix(vec3(0.25, 0.42, 0.58), vec3(0.95, 0.97, 1.0), day);
          gl_FragColor = vec4(color, alpha);
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    this.cloudShell = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.011, 96, 72),
      cloudMaterial,
    );
    parent.add(this.cloudShell);

    // Fresnel azul: la esfera ligeramente más grande hace visible el halo.
    const atmosphereMaterial = new THREE.ShaderMaterial({
      uniforms: { uSunDirection: sharedUniform },
      vertexShader,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDirection;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPosition;
        void main() {
          vec3 normal = normalize(vWorldNormal);
          vec3 towardCamera = normalize(cameraPosition - vWorldPosition);
          float viewDot = abs(dot(normal, towardCamera));
          float rim = pow(1.0 - viewDot, 2.6) * smoothstep(0.0, 0.28, viewDot);
          float day = smoothstep(-0.4, 0.55, dot(normal, normalize(uSunDirection)));
          float opacity = rim * mix(0.10, 0.48, day);
          vec3 color = mix(vec3(0.025, 0.10, 0.38), vec3(0.12, 0.47, 0.90), day);
          gl_FragColor = vec4(color, opacity);
          #include <colorspace_fragment>
        }
      `,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.045, 96, 72),
      atmosphereMaterial,
    );
    parent.add(this.atmosphere);
  }

  update(seconds: number, sunWorld: THREE.Vector3, earthWorld: THREE.Vector3): void {
    this.tempDirection.copy(sunWorld).sub(earthWorld).normalize();
    this.sunDirection.copy(this.tempDirection);
    this.surface.rotation.y = -0.65 + (seconds / EARTH_ROTATION_SECONDS) * TAU;
    this.cloudShell.rotation.y = -0.60 + (seconds / CLOUD_ROTATION_SECONDS) * TAU;
  }
}
