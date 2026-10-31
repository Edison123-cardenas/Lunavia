import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/** Bloom selectivo suave (capa 1), sin blanquear la Tierra o las estrellas. */
export class SolarBloom {
  private readonly bloomLayer = new THREE.Layers();
  private readonly darkMesh = new THREE.MeshBasicMaterial({ color: 0x000000 });
  private readonly darkLine = new THREE.LineBasicMaterial({ color: 0x000000 });
  private readonly darkPoints = new THREE.PointsMaterial({ color: 0x000000, size: 0.01 });
  private readonly darkSprite = new THREE.SpriteMaterial({ color: 0x000000 });
  private readonly originals = new Map<THREE.Object3D, THREE.Material | THREE.Material[]>();
  private readonly hiddenVolumes = new Set<THREE.Object3D>();
  private readonly bloomComposer: EffectComposer;
  private readonly finalComposer: EffectComposer;

  constructor(
    renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    camera: THREE.Camera,
  ) {
    this.bloomLayer.set(1);
    const bloomTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.bloomComposer = new EffectComposer(renderer, bloomTarget);
    this.bloomComposer.renderToScreen = false;
    this.bloomComposer.addPass(new RenderPass(scene, camera));
    this.bloomComposer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.72, 0.4, 0.85));

    const mergePass = new ShaderPass(
      new THREE.ShaderMaterial({
        uniforms: {
          baseTexture: { value: null },
          bloomTexture: { value: this.bloomComposer.renderTarget2.texture },
        },
        vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
        fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D baseTexture;
        uniform sampler2D bloomTexture;
        void main() {
          gl_FragColor = texture2D(baseTexture, vUv)
                        + texture2D(bloomTexture, vUv) * 0.45;
        }
      `,
        depthTest: false,
        depthWrite: false,
      }),
      'baseTexture',
    );

    const finalTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.finalComposer = new EffectComposer(renderer, finalTarget);
    this.finalComposer.addPass(new RenderPass(scene, camera));
    this.finalComposer.addPass(mergePass);
    this.finalComposer.addPass(new OutputPass());
  }

  setSize(width: number, height: number): void {
    this.bloomComposer.setSize(
      Math.max(1, Math.round(width / 2)),
      Math.max(1, Math.round(height / 2)),
    );
    this.finalComposer.setSize(width, height);
  }

  private darkenOtherObjects = (object: THREE.Object3D): void => {
    if (object.userData['skipSolarBloom'] === true) {
      if (object.visible) {
        object.visible = false;
        this.hiddenVolumes.add(object);
      }
      return;
    }
    if (object.layers.test(this.bloomLayer)) return;
    const drawable = object as THREE.Object3D & {
      material?: THREE.Material | THREE.Material[];
      isMesh?: boolean;
      isLine?: boolean;
      isPoints?: boolean;
      isSprite?: boolean;
    };
    if (!drawable.material) return;
    let replacement: THREE.Material;
    if (drawable.isPoints) replacement = this.darkPoints;
    else if (drawable.isLine) replacement = this.darkLine;
    else if (drawable.isSprite) replacement = this.darkSprite;
    else if (drawable.isMesh) replacement = this.darkMesh;
    else return;
    this.originals.set(object, drawable.material);
    drawable.material = replacement;
  };

  private restoreObject = (object: THREE.Object3D): void => {
    if (this.hiddenVolumes.delete(object)) object.visible = true;
    const material = this.originals.get(object);
    if (!material) return;
    (object as THREE.Mesh).material = material;
    this.originals.delete(object);
  };

  render(): void {
    const originalBackground = this.scene.background;
    this.scene.background = new THREE.Color(0x000000);
    this.scene.traverse(this.darkenOtherObjects);
    try {
      this.bloomComposer.render();
    } finally {
      this.scene.traverse(this.restoreObject);
      this.scene.background = originalBackground;
    }
    this.finalComposer.render();
  }

  dispose(): void {
    this.bloomComposer.passes.forEach((pass) => pass.dispose());
    this.finalComposer.passes.forEach((pass) => pass.dispose());
    this.bloomComposer.dispose();
    this.finalComposer.dispose();
    this.darkMesh.dispose();
    this.darkLine.dispose();
    this.darkPoints.dispose();
    this.darkSprite.dispose();
  }
}
