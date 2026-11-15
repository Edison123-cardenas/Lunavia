import { CommonModule } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, Input, NgZone, OnChanges, OnDestroy, SimpleChanges, ViewChild } from '@angular/core';
import * as THREE from 'three';
import type { VisibilitySample } from '../../core/lunar-models';
import { elevationTop, horizonPosition, IDEAL_HORIZON_PERCENT, terrainOverlay } from './horizon-projection';

/** Illustrative landscape; only the live angular positions affect the overlay. */
@Component({
  selector: 'app-horizon-scene',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './horizon-scene.html',
  styleUrl: './horizon-scene.css',
})
export class HorizonScene implements AfterViewInit, OnChanges, OnDestroy {
  @Input() sample?: VisibilitySample;
  @Input() marginDegrees = 0;
  @Input() terrain?: readonly number[];
  @ViewChild('bodies', { static: true }) bodies!: ElementRef<HTMLDivElement>;

  readonly idealHorizon = IDEAL_HORIZON_PERCENT;
  overlay?: ReturnType<typeof terrainOverlay>;
  readonly cardinalMarks = [
    { label: 'N', x: 6 }, { label: 'E', x: 28 }, { label: 'S', x: 50 },
    { label: 'O', x: 72 }, { label: 'N', x: 94 },
  ];
  ready = false;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  private renderer?: THREE.WebGLRenderer;
  private sun?: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private earth?: THREE.Group;
  private earthSurface?: THREE.MeshStandardMaterial;
  private clouds?: THREE.MeshStandardMaterial;
  private atmosphere?: THREE.ShaderMaterial;
  private resizeObserver?: ResizeObserver;
  private readonly textures: THREE.Texture[] = [];
  private frameId = 0;
  private destroyed = false;
  private width = 1;
  private height = 1;

  constructor(private readonly zone: NgZone, private readonly cdr: ChangeDetectorRef) {}

  get marginTop(): number { return elevationTop(Number(this.marginDegrees)); }
  get sunPosition() { return horizonPosition(this.sample?.sunAzimuth ?? 0, this.sample?.sunElevation ?? 0, this.overlay?.scale); }
  get earthPosition() { return horizonPosition(this.sample?.earthAzimuth ?? 0, this.sample?.earthElevation ?? 0, this.overlay?.scale); }
  get description(): string {
    if (!this.sample) return 'Paisaje lunar ilustrativo. No hay datos para el periodo seleccionado.';
    const model = this.overlay ? 'Relieve LOLA' : 'Horizonte ideal de cero grados';
    const sun = this.sample.sunVisible ? 'visible' : 'fuera del umbral';
    const earth = this.sample.earthVisible ? 'visible' : 'fuera del umbral';
    return `Paisaje lunar ilustrativo. ${model} con margen de ${this.marginDegrees} grados. Sol a ${this.sample.sunElevation.toFixed(1)} grados, ${sun}. Tierra a ${this.sample.earthElevation.toFixed(1)} grados, ${earth}.`;
  }

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      // The local landscape, labels and textured fallbacks stay usable without WebGL.
      void this.initialize().catch(() => {
        this.renderer?.dispose();
        this.renderer?.domElement.remove();
        this.renderer = undefined;
      });
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['terrain'] || changes['marginDegrees']) {
      this.overlay = this.terrain ? terrainOverlay(this.terrain, this.marginDegrees) : undefined;
    }
    this.invalidate();
  }

  private async initialize(): Promise<void> {
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    Object.assign(this.renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });
    this.bodies.nativeElement.appendChild(this.renderer.domElement);
    this.camera.position.z = 150;
    const light = new THREE.DirectionalLight(0xfff5e8, 3.2);
    light.position.set(-1.7, 1.2, 2.5);
    this.scene.add(light, new THREE.AmbientLight(0xaccaf1, 0.16));

    const loader = new THREE.TextureLoader();
    const load = async (file: string) => {
      const texture = await loader.loadAsync(new URL(file, document.baseURI).href);
      if (this.destroyed) texture.dispose();
      else this.textures.push(texture);
      return texture;
    };
    const [solarMap, earthMap, cloudMap] = await Promise.all([
      load('textures/2k_sun.jpg'), load('textures/2k_earth_daymap.jpg'), load('textures/lunavia_clouds.png'),
    ]);
    if (this.destroyed) return;
    solarMap.colorSpace = earthMap.colorSpace = cloudMap.colorSpace = THREE.SRGBColorSpace;
    for (const texture of [solarMap, earthMap, cloudMap]) texture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    this.sun = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.ShaderMaterial({
      uniforms: { surface: { value: solarMap }, opacity: { value: 1 } },
      vertexShader: `varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
        void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal); vView = vec3(0.0, 0.0, 1.0);
          gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform sampler2D surface; uniform float opacity;
        varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
        void main() { vec3 tex = texture2D(surface, vUv).rgb;
          float detail = dot(tex, vec3(0.3, 0.59, 0.11));
          vec3 color = mix(vec3(1.0, 0.40, 0.025), vec3(1.0, 0.94, 0.52), pow(detail, 0.75));
          float limb = 0.78 + 0.22 * pow(max(dot(normalize(vNormal), normalize(vView)), 0.0), 0.35);
          gl_FragColor = vec4(color * limb, opacity);
          #include <colorspace_fragment>
        }`,
      transparent: true, toneMapped: false,
    }));
    this.sun.name = 'horizon-textured-sun';
    this.sun.rotation.set(0.12, 0.8, 0.1);
    this.scene.add(this.sun);

    this.earth = new THREE.Group();
    this.earth.name = 'horizon-textured-earth';
    this.earth.rotation.set(0.15, 1.1, 0.3);
    this.earthSurface = new THREE.MeshStandardMaterial({ map: earthMap, roughness: 0.85, metalness: 0, transparent: true });
    this.clouds = new THREE.MeshStandardMaterial({ map: cloudMap, roughness: 1, transparent: true, depthWrite: false });
    this.atmosphere = new THREE.ShaderMaterial({
      uniforms: { opacity: { value: 1 } },
      vertexShader: `varying vec3 vNormal; varying vec3 vView;
        void main() { vec4 p = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal); vView = vec3(0.0, 0.0, 1.0);
          gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform float opacity; varying vec3 vNormal; varying vec3 vView;
        void main() { float rim = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 3.5);
          float lit = 0.35 + 0.65 * max(dot(normalize(vNormal), normalize(vec3(-1.7, 1.2, 2.5))), 0.0);
          gl_FragColor = vec4(0.28, 0.65, 1.0, rim * lit * opacity * 0.65);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, toneMapped: false,
    });
    this.earth.add(
      new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), this.earthSurface),
      new THREE.Mesh(new THREE.SphereGeometry(1.014, 64, 48), this.clouds),
      new THREE.Mesh(new THREE.SphereGeometry(1.055, 64, 48), this.atmosphere),
    );
    this.scene.add(this.earth);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.bodies.nativeElement);
    this.resize();
    this.zone.run(() => { this.ready = true; this.cdr.markForCheck(); });
  }

  private resize(): void {
    if (!this.renderer || this.destroyed) return;
    const rect = this.bodies.nativeElement.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.left = -this.width / 2;
    this.camera.right = this.width / 2;
    this.camera.top = this.height / 2;
    this.camera.bottom = -this.height / 2;
    this.camera.updateProjectionMatrix();
    this.invalidate();
  }

  private readonly invalidate = (): void => {
    if (this.destroyed || !this.renderer || this.frameId) return;
    this.zone.runOutsideAngular(() => {
      this.frameId = requestAnimationFrame(() => {
        this.frameId = 0;
        this.render();
      });
    });
  };

  private render(): void {
    if (!this.renderer || !this.sun || !this.earth) return;
    this.sun.visible = this.earth.visible = !!this.sample;
    if (this.sample) {
      // Matches the CSS radii, including a narrower card on desktop and mobile.
      const compact = window.matchMedia('(max-width: 760px)').matches;
      this.sun.scale.setScalar(compact ? 17 : 22);
      this.earth.scale.setScalar(compact ? 15 : 19);
      const place = (body: THREE.Object3D, point: { x: number; y: number }) => {
        body.position.set((point.x / 100 - 0.5) * this.width, (0.5 - point.y / 100) * this.height, 0);
      };
      place(this.sun, this.sunPosition);
      place(this.earth, this.earthPosition);
      const sunOpacity = this.sample.sunVisible ? 1 : 0.22;
      const earthOpacity = this.sample.earthVisible ? 1 : 0.4;
      this.sun.material.uniforms['opacity'].value = sunOpacity;
      this.earthSurface!.opacity = earthOpacity;
      this.clouds!.opacity = earthOpacity;
      this.atmosphere!.uniforms['opacity'].value = earthOpacity;
    }
    this.renderer.render(this.scene, this.camera);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    this.resizeObserver?.disconnect();
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) material.dispose();
    });
    for (const texture of this.textures) texture.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.renderer?.domElement.remove();
  }
}
