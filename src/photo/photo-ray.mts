import type * as Three from 'three';
import type { MeshBVH } from 'three-mesh-bvh';
import type {
  PathTracingSceneGeneratorResult,
  GradientEquirectTexture as GradientTexture,
} from 'three-gpu-pathtracer';
import type { DeviceProfile } from './photo-ray-budget.mjs';
import type { PhotoScene } from './photo-scene.mjs';
import { isMesh, isTexture } from '../rendering/renderer-types';
import * as vendor from '../vendor/photo-pathtracer.js';
// The pinned path tracer exposes an internal renderer not covered by its published declarations.
// Keep this boundary explicit and version-specific; the GPU smoke test exercises this API.
interface Resource {
  dispose?(): void;
  disposeTarget?(): void;
}
interface UniformResource<Args extends unknown[]> extends Resource {
  updateFrom(...args: Args): void;
}
interface TextureResource extends Resource {
  setTextures(
    renderer: Three.WebGLRenderer,
    textures: Three.Texture[],
    width?: number,
    height?: number,
  ): void;
}
type Attribute = Three.BufferAttribute | Three.InterleavedBufferAttribute;
interface RayMaterial extends Omit<Three.ShaderMaterial, 'lights'> {
  bvh: UniformResource<[MeshBVH]>;
  attributesArray: UniformResource<Attribute[]>;
  materialIndexAttribute: UniformResource<[Attribute]>;
  materials: UniformResource<[Three.Material[], Three.Texture[]]>;
  textures: TextureResource;
  lights: UniformResource<[Three.Light[], Three.Texture[]]>;
  iesProfiles: TextureResource;
  envMapInfo: UniformResource<[Three.Texture]>;
  stratifiedTexture: Resource;
  stratifiedOffsetTexture: Resource;
  bounces: number;
  transmissiveBounces: number;
  filterGlossyFactor: number;
  setDefine(key: string, value: number): void;
  backgroundMap: Three.Texture;
  backgroundAlpha: number;
  environmentIntensity: number;
}
interface RayRenderer {
  material: RayMaterial;
  tiles: Three.Vector2;
  stableNoise: boolean;
  alpha: boolean;
  _fsQuad: { _mesh: Three.Mesh };
  _blendQuad?: { material: Three.Material };
  compileMaterial(): Promise<void>;
  setCamera(camera: Three.PerspectiveCamera): void;
  setSize(w: number, h: number): void;
  reset(): void;
  samples: number;
  isCompiling: boolean;
  update(): void;
  target: Three.WebGLRenderTarget;
  dispose(): void;
}
const { PathTracingRenderer, PathTracingSceneGenerator, GradientEquirectTexture } =
  vendor as unknown as {
    PathTracingRenderer: new (renderer: Three.WebGLRenderer) => RayRenderer;
    PathTracingSceneGenerator: typeof import('three-gpu-pathtracer').PathTracingSceneGenerator;
    GradientEquirectTexture: typeof import('three-gpu-pathtracer').GradientEquirectTexture;
  };
import { createPhotoDenoiser } from './photo-denoise.mjs';
import { geometryBudget, rayBudget } from './photo-ray-budget.mjs';
/** True multi-bounce Monte Carlo path tracing. No raster image fallback. */
export function raySupport(renderer: Three.WebGLRenderer) {
  return (
    !!renderer.capabilities.isWebGL2 &&
    renderer.extensions.has('EXT_color_buffer_float') &&
    renderer.extensions.has('EXT_float_blend')
  );
}
export async function makeRayPhoto(
  T: typeof Three,
  renderer: Three.WebGLRenderer,
  scene: PhotoScene,
  camera: Three.PerspectiveCamera,
  width: number,
  height: number,
  profile: DeviceProfile,
  { cancelled = () => false }: { cancelled?: () => boolean } = {},
) {
  const budget = rayBudget(profile);
  if (!raySupport(renderer)) throw Error('Path tracing is not supported on this device.');
  const gl = renderer.getContext() as WebGL2RenderingContext,
    cap = {
      size: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      layers: gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS),
    };
  const textures = new Map<string, Three.Texture>(),
    materials = new Set<Three.Material>();
  let triangles = 0;
  scene.updateMatrixWorld(true);
  scene.traverseVisible((o) => {
    if (!isMesh(o)) return;
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      materials.add(m);
      for (const v of Object.values(m))
        if (isTexture(v)) textures.set(v.source.uuid + ':' + v.colorSpace, v);
    }
  });
  const dimension = geometryBudget({ triangles, textures: textures.size }, budget, cap);
  if (!dimension || materials.size > cap.size)
    throw Error('Scene exceeds the safe rendering budget. Select an individual room.');
  let tracer: RayRenderer | undefined,
    generated: PathTracingSceneGeneratorResult | undefined,
    background: GradientTexture | undefined,
    denoiser: ReturnType<typeof createPhotoDenoiser> | undefined,
    disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    denoiser?.dispose();
    if (tracer) {
      const m = tracer.material;
      for (const key of [
        'bvh',
        'attributesArray',
        'materialIndexAttribute',
        'materials',
        'textures',
        'lights',
        'iesProfiles',
        'envMapInfo',
        'stratifiedTexture',
        'stratifiedOffsetTexture',
      ] as const) {
        m[key]?.disposeTarget?.();
        m[key]?.dispose?.();
      }
      m.dispose();
      tracer._blendQuad?.material?.dispose();
      tracer.dispose();
    }
    background?.dispose();
    generated?.geometry?.dispose();
    renderer.setRenderTarget(null);
  }
  try {
    const gen = new PathTracingSceneGenerator(scene);
    gen.bvhOptions = { maxLeafTris: 4 };
    generated = gen.generate();
    if (cancelled()) throw Error('Render cancelled');
    tracer = new PathTracingRenderer(renderer);
    const compileCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // Compile synchronously with a camera: queued compileAsync polling can outlive cancellation.
    tracer.compileMaterial = function () {
      renderer.compile(this._fsQuad._mesh, compileCamera);
      return Promise.resolve();
    };
    tracer.tiles.set(profile.name === 'desktop' ? 2 : 3, profile.name === 'desktop' ? 2 : 3);
    tracer.stableNoise = true;
    tracer.alpha = false;
    const material = tracer.material;
    material.bounces = budget.bounces;
    material.transmissiveBounces = 4;
    material.filterGlossyFactor = 0.6;
    material.setDefine('FEATURE_MIS', 1);
    const { geometry, bvh } = generated;
    material.bvh.updateFrom(bvh);
    material.attributesArray.updateFrom(
      geometry.attributes.normal,
      geometry.attributes.tangent,
      geometry.attributes.uv,
      geometry.attributes.color,
    );
    material.materialIndexAttribute.updateFrom(geometry.attributes.materialIndex);
    const maps = [...textures.values()].sort((a, b) =>
      a.uuid < b.uuid ? -1 : a.uuid > b.uuid ? 1 : 0,
    );
    material.textures.setTextures(renderer, maps, dimension, dimension);
    material.materials.updateFrom(generated.materials, maps);
    material.lights.updateFrom(generated.lights, generated.iesTextures);
    material.iesProfiles.setTextures(renderer, generated.iesTextures);
    background = new GradientEquirectTexture(32);
    background.topColor.set(scene.background instanceof T.Color ? scene.background : 0xc4d8e8);
    background.bottomColor.set(scene.background instanceof T.Color ? scene.background : 0xe6d6c1);
    background.update();
    material.backgroundMap = background;
    material.backgroundAlpha = 1;
    material.envMapInfo.updateFrom(scene.environment || background);
    material.environmentIntensity = scene.environmentIntensity ?? 0.6;
    camera.updateMatrixWorld(true);
    tracer.setCamera(camera);
    tracer.setSize(width, height);
    tracer.reset();
    denoiser = createPhotoDenoiser(T, renderer, scene, camera, width, height);
    const activeTracer = tracer,
      activeDenoiser = denoiser;
    return {
      get samples() {
        return activeTracer.samples;
      },
      get compiling() {
        return activeTracer.isCompiling;
      },
      step() {
        activeTracer.update();
      },
      draw(denoise = true) {
        activeDenoiser.draw(activeTracer.target.texture, denoise, activeTracer.samples);
      },
      stats: {
        triangles,
        textures: textures.size,
        textureSize: dimension,
        bounces: budget.bounces,
      },
      dispose,
    };
  } catch (e) {
    dispose();
    throw e;
  }
}
