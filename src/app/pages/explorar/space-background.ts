import * as THREE from 'three';

/** Fondo de profundidad infinita: nebulosidad tenue y estrellas redondas. */
export function createSpaceBackground(texture: THREE.Texture): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    uniforms: { uSky: { value: texture }, uAspect: { value: 1.7 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSky;
      uniform float uAspect;
      varying vec2 vUv;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        // Se usa una zona amplia de la textura, evitando ampliar unos pocos
        // píxeles de una esfera de 2K hasta cubrir toda la pantalla.
        vec2 p = (vUv - vec2(0.82, 0.5)) * vec2(uAspect, 1.0);
        // Rotar en coordenadas con la misma escala en ambos ejes evita
        // estirar cada estrella en una raya diagonal.
        float angle = 0.87;
        mat2 rotation = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
        vec2 rotated = rotation * p;
        vec2 skyUv = rotated * vec2(0.5, 1.0) * 0.80 + vec2(0.55, 0.51);
        skyUv = clamp(skyUv, 0.001, 0.999);
        vec3 sky = texture2D(uSky, skyUv).rgb;
        float lane = rotated.y;
        float dust = 0.65 + hash(floor(vUv * vec2(1000.0, 700.0))) * 0.35;
        vec3 haze = vec3(0.002, 0.005, 0.015) * exp(-lane * lane * 34.0) * dust;
        vec3 color = vec3(0.0006, 0.0013, 0.003) + sky * 2.7 + haze;
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const background = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  background.frustumCulled = false;
  background.renderOrder = -1000;
  background.onBeforeRender = (_renderer, _scene, camera) => {
    material.uniforms['uAspect'].value = (camera as THREE.PerspectiveCamera).aspect;
  };
  return background;
}

export function createStars(): THREE.Points {
  let seed = 271828;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const positions: number[] = [];
  const sizes: number[] = [];
  const brightness: number[] = [];
  for (let i = 0; i < 52000; i++) {
    const azimuth = random() * Math.PI * 2;
    const z = random() * 2 - 1;
    const radial = Math.sqrt(1 - z * z);
    positions.push(210 * radial * Math.cos(azimuth), 210 * z, 210 * radial * Math.sin(azimuth));
    const prominent = i % 85 === 0;
    sizes.push(prominent ? 5 + random() * 4 : 0.8 + random() * 1.35);
    brightness.push(prominent ? 0.9 : 0.15 + random() * 0.55);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  geometry.setAttribute('aBrightness', new THREE.Float32BufferAttribute(brightness, 1));
  const stars = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) } },
      vertexShader: /* glsl */ `
      uniform float uPixelRatio;
      attribute float aSize;
      attribute float aBrightness;
      varying float vBrightness;
      varying float vSize;
      void main() {
        vBrightness = aBrightness;
        vSize = aSize;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio;
      }
    `,
      fragmentShader: /* glsl */ `
      varying float vBrightness;
      varying float vSize;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float core = exp(-dot(p, p) * (vSize > 4.0 ? 65.0 : 12.0));
        float cross = exp(-abs(p.x) * 65.0) * exp(-abs(p.y) * 7.0)
                    + exp(-abs(p.y) * 65.0) * exp(-abs(p.x) * 7.0);
        float alpha = (core + (vSize > 4.0 ? cross * 0.32 : 0.0)) * vBrightness;
        alpha *= 1.0 - smoothstep(0.30, 0.5, length(p));
        if (alpha < 0.012) discard;
        gl_FragColor = vec4(vec3(0.65, 0.78, 1.0), alpha);
        #include <colorspace_fragment>
      }
    `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  stars.renderOrder = -999;
  return stars;
}
