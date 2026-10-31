import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { EarthEffects } from './earth-effects';
import { SolarBloom } from './solar-bloom';
import { SolarCorona } from './solar-corona';
import { SolarProminences } from './solar-prominences';
import { BODY_RADII, CAMERA_FOV, createSceneLayout, pointOnMoonOrbit } from './scene-layout';
import { createSpaceBackground, createStars } from './space-background';

// Velocidades artísticas para que el movimiento se perciba durante una demo corta.
// No representan la escala temporal real del sistema solar.
const DEMO_MOTION = {
  earthOrbitSeconds: 46,
  moonOrbitSeconds: 13,
  sunRotationSeconds: 24,
  moonRotationSeconds: 17,
} as const;
const TAU = Math.PI * 2;

@Component({
  selector: 'app-explorar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './explorar.html',
  styleUrl: './explorar.css',
  encapsulation: ViewEncapsulation.None,
})
export class Explorar implements AfterViewInit, OnDestroy {
  @ViewChild('spaceViewport', { static: true }) viewport!: ElementRef<HTMLDivElement>;

  language: 'ES' | 'EN' = 'ES';
  paused = false;
  helpOpen = false;
  moonFocused = false;
  loading = true;
  error3d = false;
  notice = '';

  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.05, 800);
  private renderer?: THREE.WebGLRenderer;
  private labelRenderer?: CSS2DRenderer;
  private controls?: OrbitControls;
  private layout = createSceneLayout(1.7);
  private sunGroup!: THREE.Group;
  private earthGroup!: THREE.Group;
  private moonGroup!: THREE.Group;
  private sunSurface!: THREE.Mesh;
  private moonSurface!: THREE.Mesh;
  private solarCorona?: SolarCorona;
  private solarMaterial!: THREE.ShaderMaterial;
  private solarProminences?: SolarProminences;
  private solarBloom?: SolarBloom;
  private earthEffects?: EarthEffects;
  private earthOrbit?: THREE.Line;
  private moonOrbit?: THREE.Line;
  private resizeObserver?: ResizeObserver;
  private textures: THREE.Texture[] = [];
  private readonly labelTitles = new Map<string, HTMLElement>();
  private readonly leaderLines: THREE.Line[] = [];
  private frameId = 0;
  private lastFrame = 0;
  private elapsed = 0;
  private previousPaused = false;
  private homeView = true;
  private destroyed = false;
  private readonly sunDrift = new THREE.Vector3();
  private transition?: {
    start: number;
    fromCamera: THREE.Vector3;
    toCamera: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
  };

  constructor(
    private readonly zone: NgZone,
    private readonly cdr: ChangeDetectorRef,
    private readonly router: Router,
  ) {}

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.initializeScene().catch((error) => {
        if (this.destroyed) return;
        console.error('No se pudo iniciar la escena de LUNAVIA:', error);
        this.zone.run(() => {
          this.loading = false;
          this.error3d = true;
          this.cdr.markForCheck();
        });
      });
    });
  }

  private async initializeScene(): Promise<void> {
    const host = this.viewport.nativeElement;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    host.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.domElement.className = 'planet-label-layer';
    host.appendChild(this.labelRenderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.rotateSpeed = 0.4;
    this.controls.zoomSpeed = 0.8;
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 100;
    this.controls.addEventListener('start', () => {
      this.homeView = false;
    });

    const paths = [
      '2k_sun.jpg',
      '2k_earth_daymap.jpg',
      '2k_earth_nightmap.jpg',
      'lunavia_clouds.png',
      '2k_moon.jpg',
      '2k_stars_milky_way.jpg',
    ];
    const loader = new THREE.TextureLoader();
    // Rutas relativas para que también funcionen al desplegar en un subdirectorio.
    const textures = await Promise.all(
      paths.map(async (name) => {
        const texture = await loader.loadAsync(`textures/${name}`);
        if (this.destroyed) texture.dispose();
        else this.textures.push(texture);
        return texture;
      }),
    );
    if (this.destroyed) return;
    textures.forEach((texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(this.renderer!.capabilities.getMaxAnisotropy(), 8);
    });
    const [sun, day, night, clouds, moon, sky] = textures;
    this.scene.background = new THREE.Color('#02050d');
    this.scene.add(createSpaceBackground(sky), createStars());
    this.scene.add(new THREE.AmbientLight(0x8196b3, 0.22));
    const sunlight = new THREE.DirectionalLight(0xffefd8, 2.4);
    sunlight.position.set(-20, 6, 16);
    this.scene.add(sunlight);
    this.createSun(sun);
    this.createEarth(day, night, clouds);
    this.createMoon(moon);
    this.solarBloom = new SolarBloom(this.renderer, this.scene, this.camera);
    this.resizeScene();
    this.resizeObserver = new ResizeObserver(() => this.resizeScene());
    this.resizeObserver.observe(host);
    this.zone.run(() => {
      this.loading = false;
      this.cdr.markForCheck();
    });
    this.frameId = requestAnimationFrame(this.animateFrame);
  }

  private createSun(texture: THREE.Texture): void {
    this.sunGroup = new THREE.Group();
    this.solarMaterial = new THREE.ShaderMaterial({
      uniforms: { uSunTexture: { value: texture }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-viewPosition.xyz);
          gl_Position = projectionMatrix * viewPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uSunTexture;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                     mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec2 drift = vec2(noise(vUv * 18.0 + uTime * 0.014),
                            noise(vUv * 21.0 - uTime * 0.011));
          vec2 uv = vUv + (drift - 0.5) * 0.004 + vec2(uTime * 0.0006, 0.0);
          vec3 source = texture2D(uSunTexture, uv).rgb;
          float granules = noise(uv * vec2(1400.0, 700.0));
          float fine = noise(uv * vec2(2400.0, 1200.0));
          // Conservar el detalle fotográfico, sin sustituirlo por manchas de ruido.
          vec3 color = pow(source, vec3(1.35)) * vec3(1.85, 1.0, 0.12);
          color *= 0.72 + granules * 0.30 + fine * 0.14;
          float facing = max(dot(normalize(vNormalView), normalize(vViewDir)), 0.0);
          color *= mix(0.62, 1.0, pow(facing, 0.32));
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }
      `,
      toneMapped: false,
    });
    this.sunSurface = new THREE.Mesh(
      new THREE.SphereGeometry(BODY_RADII.sun, 128, 96),
      this.solarMaterial,
    );
    this.sunSurface.rotation.set(0.08, 0.4, 0.1);
    this.sunSurface.layers.enable(1);
    this.sunGroup.add(this.sunSurface);
    this.solarProminences = new SolarProminences(this.sunSurface, BODY_RADII.sun);
    this.createSolarCorona();
    this.addPlanetLabel(this.sunGroup, 'sun', new THREE.Vector3(BODY_RADII.sun + 1.0, 3.4, 0));
    this.scene.add(this.sunGroup);
  }

  private createSolarCorona(): void {
    this.solarCorona = new SolarCorona(this.sunSurface, BODY_RADII.sun);
  }

  private createEarth(day: THREE.Texture, night: THREE.Texture, clouds: THREE.Texture): void {
    this.earthGroup = new THREE.Group();
    this.earthEffects = new EarthEffects(this.earthGroup, BODY_RADII.earth, day, night, clouds);
    this.addPlanetLabel(this.earthGroup, 'earth', new THREE.Vector3(2.5, 1.85, 0));
    this.scene.add(this.earthGroup);
  }

  private createMoon(texture: THREE.Texture): void {
    this.moonGroup = new THREE.Group();
    this.moonSurface = new THREE.Mesh(
      new THREE.SphereGeometry(BODY_RADII.moon, 72, 48),
      new THREE.MeshPhongMaterial({ map: texture, color: 0xe9e8e3, shininess: 1 }),
    );
    this.moonSurface.rotation.y = 0.8;
    this.moonGroup.add(this.moonSurface);
    this.addPlanetLabel(this.moonGroup, 'moon', new THREE.Vector3(0.72, 0.9, 0));
    this.earthGroup.add(this.moonGroup);
  }

  private rebuildOrbits(): void {
    for (const orbit of [this.earthOrbit, this.moonOrbit]) {
      if (!orbit) continue;
      orbit.removeFromParent();
      orbit.geometry.dispose();
      (orbit.material as THREE.Material).dispose();
    }
    const earthPoints: THREE.Vector3[] = [];
    const moonPoints: THREE.Vector3[] = [];
    const colors: number[] = [];
    for (let i = 0; i <= 360; i++) {
      const angle = (i / 360) * Math.PI * 2;
      const point = this.layout.earthAxis
        .clone()
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(this.layout.earthMinorAxis, Math.sin(angle));
      earthPoints.push(point);
      const color = new THREE.Color(0xdba344).lerp(
        new THREE.Color(0x587eae),
        THREE.MathUtils.smoothstep(point.x, 0, this.layout.earthAxis.x * 0.75),
      );
      colors.push(color.r * 0.36, color.g * 0.36, color.b * 0.36);
      moonPoints.push(pointOnMoonOrbit(angle, this.layout));
    }
    const earthGeometry = new THREE.BufferGeometry().setFromPoints(earthPoints);
    earthGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.earthOrbit = new THREE.Line(
      earthGeometry,
      new THREE.LineBasicMaterial({ vertexColors: true, depthWrite: false }),
    );
    this.earthOrbit.renderOrder = -10;
    this.sunGroup.add(this.earthOrbit);
    this.moonOrbit = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(moonPoints),
      new THREE.LineDashedMaterial({
        color: 0x465263,
        depthWrite: false,
        dashSize: 0.1,
        gapSize: 0.08,
      }),
    );
    // Dibujar primero la guía permite que la Tierra oculte su proyección.
    // El satélite sí recorre la elipse 3D completa, con profundidad real.
    this.moonOrbit.renderOrder = -10;
    this.moonOrbit.computeLineDistances();
    this.earthGroup.add(this.moonOrbit);
  }

  private addPlanetLabel(parent: THREE.Group, type: string, position: THREE.Vector3): void {
    const element = document.createElement('div');
    element.className = `planet-label ${type}`;
    element.setAttribute('aria-hidden', 'true');
    const dot = document.createElement('span');
    dot.className = 'planet-dot';
    const title = document.createElement('span');
    element.append(dot, title);
    this.labelTitles.set(type, title);
    const label = new CSS2DObject(element);
    label.center.set(0, 0.5);
    label.position.copy(position);
    parent.add(label);
    const radius =
      type === 'sun' ? BODY_RADII.sun : type === 'earth' ? BODY_RADII.earth : BODY_RADII.moon;
    const anchor = position
      .clone()
      .normalize()
      .multiplyScalar(radius * 1.015);
    const leader = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([anchor, position]),
      new THREE.LineBasicMaterial({
        color: type === 'earth' ? 0xb8dfef : 0xe7c777,
        transparent: true,
        opacity: 0.72,
      }),
    );
    parent.add(leader);
    this.leaderLines.push(leader);
    this.updateLabelLanguage();
  }

  private updateLabelLanguage(): void {
    const names: Record<string, string> =
      this.language === 'ES'
        ? { sun: 'Sol', earth: 'Tierra', moon: 'Luna' }
        : { sun: 'Sun', earth: 'Earth', moon: 'Moon' };
    this.labelTitles.forEach((title, type) => {
      title.textContent = names[type];
    });
  }

  private updateOrbitalPositions(): void {
    // El Sol conserva el papel de centro visual, pero no queda congelado:
    // deriva suavemente, rota y mantiene corona/protuberancias en movimiento.
    this.sunDrift.set(
      Math.sin(this.elapsed * 0.31) * 0.14,
      Math.sin(this.elapsed * 0.47) * 0.2,
      Math.cos(this.elapsed * 0.23) * 0.1,
    );
    this.sunGroup.position.copy(this.layout.sun).add(this.sunDrift);

    const earthAngle = (this.elapsed / DEMO_MOTION.earthOrbitSeconds) * TAU;
    const moonAngle =
      this.layout.moonInitialAngle + (this.elapsed / DEMO_MOTION.moonOrbitSeconds) * TAU;
    this.earthGroup.position
      .copy(this.sunGroup.position)
      .addScaledVector(this.layout.earthAxis, Math.cos(earthAngle))
      .addScaledVector(this.layout.earthMinorAxis, Math.sin(earthAngle));
    pointOnMoonOrbit(moonAngle, this.layout, this.moonGroup.position);

    this.sunSurface.rotation.y = 0.4 + (this.elapsed / DEMO_MOTION.sunRotationSeconds) * TAU;
    this.sunSurface.rotation.z = 0.1 + Math.sin(this.elapsed * 0.38) * 0.025;
    const solarPulse = 1 + Math.sin(this.elapsed * 1.15) * 0.0035;
    this.sunSurface.scale.setScalar(solarPulse);

    this.moonSurface.rotation.y = 0.8 + (this.elapsed / DEMO_MOTION.moonRotationSeconds) * TAU;
    this.moonSurface.rotation.x = Math.sin(moonAngle) * 0.055;
    this.earthEffects?.update(this.elapsed, this.sunGroup.position, this.earthGroup.position);
  }

  private animateFrame = (timestamp: number): void => {
    if (this.destroyed) return;
    const delta = this.lastFrame ? Math.min((timestamp - this.lastFrame) / 1000, 0.05) : 0;
    this.lastFrame = timestamp;
    if (!this.paused) {
      this.elapsed += delta;
      this.updateOrbitalPositions();
    }
    this.solarMaterial.uniforms['uTime'].value = this.elapsed;
    this.solarCorona?.update(this.elapsed);
    this.solarProminences?.update(this.elapsed);
    if (this.transition && this.controls) {
      const transition = this.transition;
      const progress = Math.min((timestamp - transition.start) / 1800, 1);
      const smooth = progress * progress * (3 - 2 * progress);
      this.camera.position.copy(transition.fromCamera).lerp(transition.toCamera, smooth);
      this.controls.target.copy(transition.fromTarget).lerp(transition.toTarget, smooth);
      if (progress >= 1) {
        this.transition = undefined;
        this.controls.enabled = true;
        this.leaderLines.forEach((line) => {
          line.visible = false;
        });
        if (this.earthOrbit) this.earthOrbit.visible = false;
        if (this.moonOrbit) this.moonOrbit.visible = false;
        this.zone.run(() => {
          this.moonFocused = true;
          this.cdr.markForCheck();
        });
      }
    }
    this.controls?.update();
    this.solarBloom?.render();
    this.labelRenderer?.render(this.scene, this.camera);
    this.frameId = requestAnimationFrame(this.animateFrame);
  };

  private resizeScene(): void {
    if (!this.renderer || !this.labelRenderer || !this.sunGroup) return;
    const host = this.viewport.nativeElement;
    const width = Math.max(host.clientWidth, 1);
    const height = Math.max(host.clientHeight, 1);
    // Mantener el sistema estable durante la visita a la Luna o una vista manual.
    if (this.homeView && !this.transition && !this.moonFocused) {
      this.layout = createSceneLayout(width / height);
      this.sunGroup.position.copy(this.layout.sun);
      this.rebuildOrbits();
      this.updateOrbitalPositions();
      this.setHomeCamera();
    }
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.labelRenderer.setSize(width, height);
    this.solarBloom?.setSize(width, height);
  }

  private setHomeCamera(): void {
    const damping = this.controls?.enableDamping;
    if (this.controls) {
      // Consumir la inercia de un arrastre anterior antes de guardar el inicio.
      this.controls.enableDamping = false;
      this.controls.update();
    }
    this.camera.position.set(0, 0, this.layout.cameraDistance);
    this.controls?.target.set(0, 0, 0);
    this.controls?.update();
    this.controls?.saveState();
    if (this.controls) this.controls.enableDamping = damping ?? true;
  }

  togglePause(): void {
    this.paused = !this.paused;
  }

  zoom(factor: number): void {
    if (!this.controls || this.transition) return;
    this.homeView = false;
    const direction = this.camera.position.clone().sub(this.controls.target);
    direction.setLength(
      THREE.MathUtils.clamp(
        direction.length() * factor,
        this.controls.minDistance,
        this.controls.maxDistance,
      ),
    );
    this.camera.position.copy(this.controls.target).add(direction);
    this.controls.update();
  }

  resetView(): void {
    if (this.moonFocused || this.transition) this.paused = this.previousPaused;
    this.transition = undefined;
    this.moonFocused = false;
    this.notice = '';
    this.homeView = true;
    this.elapsed = 0;
    this.leaderLines.forEach((line) => {
      line.visible = true;
    });
    if (!this.controls) return;
    this.controls.enabled = true;
    this.resizeScene();
    this.controls.reset();
  }

  exploreMoon(): void {
    if (this.error3d || this.loading || !this.controls || this.transition || this.moonFocused)
      return;
    this.previousPaused = this.paused;
    this.paused = true;
    this.homeView = false;
    this.scene.updateMatrixWorld(true);
    const moon = this.moonGroup.getWorldPosition(new THREE.Vector3());
    const portrait = this.camera.aspect < 1.15;
    const target = moon
      .clone()
      .add(new THREE.Vector3(portrait ? 0 : -0.45, portrait ? 0.35 : 0, 0));
    this.transition = {
      start: performance.now(),
      fromCamera: this.camera.position.clone(),
      toCamera: target.clone().add(new THREE.Vector3(0, 0.12, Math.max(5, 5 / this.camera.aspect))),
      fromTarget: this.controls.target.clone(),
      toTarget: target,
    };
    this.controls.enabled = false;
  }

  openFutureSection(section: string): void {
    const path = section === 'Analizar' || section === 'Analyze' ? '/analizar' : '/comparar';
    void this.router.navigate([path]);
  }

  selectLunarSite(): void {
    void this.router.navigate(['/sitios']);
  }

  toggleLanguage(): void {
    this.language = this.language === 'ES' ? 'EN' : 'ES';
    this.notice = '';
    this.updateLabelLanguage();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    this.resizeObserver?.disconnect();
    this.controls?.dispose();
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose();
      if (mesh.material) {
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        materials.forEach((material) => material.dispose());
      }
    });
    this.textures.forEach((texture) => texture.dispose());
    this.solarBloom?.dispose();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
    this.labelRenderer?.domElement.remove();
  }
}
