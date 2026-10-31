import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  Output,
  QueryList,
  ViewChild,
  ViewChildren,
} from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LunarSite } from '../../core/lunar-models';
import { createStars } from '../explorar/space-background';
import { fitLunarDistance, lunarPosition } from './lunar-geometry';

@Component({
  selector: 'app-lunar-globe',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './lunar-globe.html',
  styleUrl: './lunar-globe.css',
})
export class LunarGlobe implements AfterViewInit, OnChanges, OnDestroy {
  @Input() sites: readonly LunarSite[] = [];
  @Input() selectedId = '';
  @Output() siteSelected = new EventEmitter<string>();
  @ViewChild('viewport', { static: true }) viewport!: ElementRef<HTMLDivElement>;
  @ViewChildren('marker') markers!: QueryList<ElementRef<HTMLButtonElement>>;
  @ViewChildren('leader') leaders!: QueryList<ElementRef<SVGLineElement>>;
  @ViewChildren('anchor') anchors!: QueryList<ElementRef<SVGCircleElement>>;

  loading = true;
  error = false;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(34, 1, 0.01, 400);
  private renderer?: THREE.WebGLRenderer;
  private controls?: OrbitControls;
  private resizeObserver?: ResizeObserver;
  private readonly textures: THREE.Texture[] = [];
  private frameId = 0;
  private destroyed = false;
  private ready = false;
  private fitDistance = 4;
  private transition?: { start: number; from: THREE.Vector3; rotation: THREE.Quaternion };
  private readonly turn = new THREE.Quaternion();
  private readonly point = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();

  constructor(
    private readonly zone: NgZone,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.initialize().catch((error) => {
        if (this.destroyed) return;
        console.error('No se pudo preparar el globo lunar:', error);
        this.zone.run(() => {
          this.loading = false;
          this.error = true;
          this.cdr.markForCheck();
        });
      });
    });
  }

  ngOnChanges(): void {
    this.invalidate();
  }

  private async initialize(): Promise<void> {
    const host = this.viewport.nativeElement;
    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(this.renderer.domElement);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.55;
    this.controls.zoomSpeed = 0.6;
    this.controls.addEventListener('change', this.invalidate);
    this.controls.addEventListener('start', () => {
      this.transition = undefined;
    });
    this.camera.position.copy(lunarPosition(-56, 225, this.fitDistance));
    this.controls.update();

    const loader = new THREE.TextureLoader();
    const load = async (file: string) => {
      const texture = await loader.loadAsync(new URL(file, document.baseURI).href);
      if (this.destroyed) texture.dispose();
      else this.textures.push(texture);
      return texture;
    };
    const [albedo, relief, normals] = await Promise.all([
      load('textures/lunar-albedo-4k.jpg'),
      load('textures/lunar-relief-4k.png'),
      load('textures/lunar-normal-4k.webp'),
    ]);
    if (this.destroyed) return;
    albedo.colorSpace = THREE.SRGBColorSpace;
    relief.colorSpace = THREE.NoColorSpace;
    normals.colorSpace = THREE.NoColorSpace;
    for (const texture of [albedo, relief, normals])
      texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(1, 192, 144),
      new THREE.MeshStandardMaterial({
        map: albedo,
        normalMap: normals,
        normalScale: new THREE.Vector2(1, 1),
        displacementMap: relief,
        displacementScale: 0.022,
        displacementBias: -0.011,
        color: 0xd5d8df,
        roughness: 1,
        metalness: 0,
      }),
    );
    moon.name = 'selectable-lunar-globe';
    this.scene.add(moon, createStars());
    this.scene.add(new THREE.AmbientLight(0xb4c3d9, 0.1));
    this.scene.add(new THREE.HemisphereLight(0xcbd6e8, 0x424958, 0.3));
    const key = new THREE.DirectionalLight(0xfff6e6, 3.5);
    key.position.set(-5, 3.5, 1.5);
    this.camera.add(key);
    this.scene.add(this.camera);
    this.createGrid();
    this.ready = true;
    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.zone.run(() => {
      this.loading = false;
      this.cdr.markForCheck();
    });
    this.invalidate();
  }

  private createGrid(): void {
    const material = new THREE.LineBasicMaterial({
      color: 0x9aafc8,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
    });
    const add = (points: THREE.Vector3[]) =>
      this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material));
    for (const latitude of [-75, -60, -45, -30, 0, 30, 60, 75]) {
      const points: THREE.Vector3[] = [];
      for (let longitude = -180; longitude <= 180; longitude += 2)
        points.push(lunarPosition(latitude, longitude, 1.016));
      add(points);
    }
    for (let longitude = 0; longitude < 360; longitude += 30) {
      const points: THREE.Vector3[] = [];
      for (let latitude = -90; latitude <= 90; latitude += 2)
        points.push(lunarPosition(latitude, longitude, 1.016));
      add(points);
    }
  }

  private resize(): void {
    if (!this.renderer || !this.controls || !this.ready) return;
    const host = this.viewport.nativeElement;
    const width = Math.max(1, host.clientWidth),
      height = Math.max(1, host.clientHeight);
    const ratio = this.camera.position.length() / this.fitDistance;
    this.camera.aspect = width / height;
    // Ajuste por el lado más pequeño: la esfera completa conserva un margen.
    this.fitDistance = fitLunarDistance(this.camera.aspect, this.camera.fov);
    this.controls.minDistance = this.fitDistance * 0.94;
    this.controls.maxDistance = this.fitDistance * 1.8;
    this.camera.position.setLength(this.fitDistance * THREE.MathUtils.clamp(ratio, 0.94, 1.8));
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.transition) this.transition = undefined;
    this.invalidate();
  }

  private invalidate = (): void => {
    if (!this.ready || this.destroyed || this.frameId) return;
    this.frameId = requestAnimationFrame(this.renderFrame);
  };

  private renderFrame = (now: number): void => {
    this.frameId = 0;
    if (this.destroyed || !this.renderer || !this.controls) return;
    if (this.transition) {
      const progress = Math.min((now - this.transition.start) / 650, 1);
      const eased = progress * progress * (3 - 2 * progress);
      this.turn.identity().slerp(this.transition.rotation, eased);
      this.direction.copy(this.transition.from).applyQuaternion(this.turn).normalize();
      this.camera.position.copy(this.direction).multiplyScalar(this.fitDistance);
      if (progress >= 1) this.transition = undefined;
    }
    const moving = this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.positionMarkers();
    if (moving || this.transition) this.invalidate();
  };

  private positionMarkers(): void {
    const host = this.viewport.nativeElement;
    const width = host.clientWidth,
      height = host.clientHeight;
    const markers = this.markers.toArray(),
      leaders = this.leaders.toArray(),
      anchors = this.anchors.toArray();
    this.sites.forEach((site, index) => {
      const element = markers[index]?.nativeElement;
      const line = leaders[index]?.nativeElement;
      const circle = anchors[index]?.nativeElement;
      if (!element || !line || !circle) return;
      const normal = lunarPosition(site.latitude, site.longitude);
      const visible = normal.dot(this.camera.position) > 1.02;
      element.style.visibility = visible ? 'visible' : 'hidden';
      line.style.visibility = circle.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) return;
      this.point.copy(normal).multiplyScalar(1.02).project(this.camera);
      const x = (this.point.x * 0.5 + 0.5) * width,
        y = (-this.point.y * 0.5 + 0.5) * height;
      const offsets =
        index % 2 === 0
          ? [-91, -55 - Math.floor(index / 2) * 42]
          : [92, 26 + Math.floor(index / 2) * 42];
      const half = element.offsetWidth / 2;
      const labelX = THREE.MathUtils.clamp(x + offsets[0], half + 10, width - half - 10);
      const labelY = THREE.MathUtils.clamp(y + offsets[1], 104, height - 60);
      element.style.transform = `translate3d(${labelX}px,${labelY}px,0) translate(-50%,-50%)`;
      line.setAttribute('x1', String(x));
      line.setAttribute('y1', String(y));
      line.setAttribute('x2', String(labelX));
      line.setAttribute('y2', String(labelY));
      circle.setAttribute('cx', String(x));
      circle.setAttribute('cy', String(y));
    });
  }

  choose(id: string): void {
    this.siteSelected.emit(id);
  }

  private moveTo(direction: THREE.Vector3): void {
    if (!this.controls) return;
    const damping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = damping;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.camera.position.copy(direction).multiplyScalar(this.fitDistance);
    } else
      this.transition = {
        start: performance.now(),
        from: this.camera.position.clone().normalize(),
        rotation: new THREE.Quaternion().setFromUnitVectors(
          this.camera.position.clone().normalize(),
          direction.normalize(),
        ),
      };
    this.invalidate();
  }

  viewSouthPole(): void {
    this.moveTo(lunarPosition(-86, 225));
  }
  resetView(): void {
    this.moveTo(lunarPosition(-56, 225));
  }

  zoom(factor: number): void {
    if (!this.controls) return;
    this.transition = undefined;
    this.camera.position.setLength(
      THREE.MathUtils.clamp(
        this.camera.position.length() * factor,
        this.controls.minDistance,
        this.controls.maxDistance,
      ),
    );
    this.invalidate();
  }

  onKeydown(event: KeyboardEvent): void {
    if (['+', '=', '-', 'Home'].includes(event.key)) {
      event.preventDefault();
      if (event.key === 'Home') this.resetView();
      else this.zoom(event.key === '-' ? 1.1 : 0.9);
    } else if (event.key.startsWith('Arrow')) {
      event.preventDefault();
      this.transition = undefined;
      const spherical = new THREE.Spherical().setFromVector3(this.camera.position);
      if (event.key === 'ArrowLeft') spherical.theta -= 0.08;
      if (event.key === 'ArrowRight') spherical.theta += 0.08;
      if (event.key === 'ArrowUp') spherical.phi -= 0.08;
      if (event.key === 'ArrowDown') spherical.phi += 0.08;
      spherical.makeSafe();
      this.camera.position.setFromSpherical(spherical);
      this.invalidate();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    this.resizeObserver?.disconnect();
    this.controls?.dispose();
    const geometries = new Set<THREE.BufferGeometry>(),
      materials = new Set<THREE.Material>();
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      if (mesh.material)
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material])
          materials.add(material);
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    this.textures.forEach((texture) => texture.dispose());
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}
