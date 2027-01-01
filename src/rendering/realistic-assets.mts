import type * as Three from 'three';
import type { Product, Furniture, ModelAsset } from '../domain/domain-types';
import { isMesh, isTexture, isStandardMaterial } from './renderer-types';
import type { RenderQuality } from './renderer-types';
interface AssetEntry {
  promise: Promise<Three.Group | null>;
  root: Three.Group | null;
  failed: boolean;
}
interface AssetTask {
  spec: ModelAsset;
  entry: AssetEntry;
  resolve: (root: Three.Group | null) => void;
}
interface AssetOptions {
  quality?: RenderQuality | null;
  onReady?: (file: string) => void;
  load?: ((spec: ModelAsset) => Promise<Three.Object3D | { scene: Three.Object3D }>) | null;
}
interface DetailOptions {
  quality?: RenderQuality | null;
  onReady?: () => void;
}
type MapRole = 'albedo' | 'normal' | 'roughness';
type DetailMaps = Record<MapRole, Three.Texture | null>;
import { REALISTIC_ASSETS } from './asset-manifest.mjs';
import { MATERIAL_PROFILES } from './furniture-visuals.mjs';
const cacheKey = (spec: ModelAsset) => spec.file + '#' + spec.rotation;
const local = (file: string) => new URL('./assets/' + file, document.baseURI).href;
export const assetFor = (id: string) =>
  Object.hasOwn(REALISTIC_ASSETS.models, id) ? REALISTIC_ASSETS.models[id] : null;
export const assetPreview = (id: string) => {
  const entry = assetFor(id);
  return entry?.preview ? './assets/' + entry.preview : null;
};
export const qualityPreferences = ['auto', 'performance', 'balanced', 'ultra'] as const;
export type QualityPreference = (typeof qualityPreferences)[number];
export const normalizeQuality = (value: unknown): QualityPreference =>
  value === 'performance' || value === 'balanced' || value === 'ultra' ? value : 'auto';
/** True when the browser draws 3D on the processor, without a graphics card. */
export function softwareRendering() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info'),
      name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}
export function qualityProfile({
  coarse = false,
  software = false,
  memory = 8,
  dpr = 1,
  preference = 'auto' as QualityPreference,
} = {}) {
  if (preference === 'performance')
    return {
      name: 'performance',
      textureSize: 384,
      shadows: false,
      shadowSize: 512,
      pixelRatio: Math.min(dpr, 1),
      physical: false,
      concurrency: 2,
    };
  if (preference === 'balanced')
    return {
      name: 'balanced',
      textureSize: coarse ? 512 : 1024,
      shadows: true,
      shadowSize: coarse ? 1024 : 2048,
      pixelRatio: Math.min(dpr, coarse ? 1.5 : 2),
      physical: true,
      concurrency: 2,
    };
  if (preference === 'ultra')
    return {
      name: 'ultra',
      textureSize: coarse ? 1024 : 2048,
      shadows: true,
      shadowSize: coarse ? 2048 : 4096,
      pixelRatio: Math.min(dpr, coarse ? 1.5 : 2),
      physical: true,
      concurrency: 3,
    };
  // Safari caps the reported core count on every iPhone and gives no memory
  // figure, so a low core count says nothing about a phone's graphics.
  const low = software || (coarse && memory <= 3);
  return {
    name: low ? 'economy' : coarse ? 'mobile' : 'desktop',
    textureSize: low ? 384 : coarse ? 512 : 1024,
    shadows: !low,
    shadowSize: coarse ? 1024 : 2048,
    pixelRatio: Math.min(dpr, low ? 1 : coarse ? 1.5 : 2),
    physical: !low,
    concurrency: coarse ? 2 : 3,
  };
}
/** Normalize geometry to the saved object's original millimetre envelope.
 * The product's physical dimensions, rotation and collision model remain canonical. */
export function normalizeAsset(T: typeof Three, root: Three.Object3D, rotation = 0) {
  root.rotation.y += (rotation * Math.PI) / 180;
  root.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(root),
    size = b.getSize(new T.Vector3()),
    center = b.getCenter(new T.Vector3());
  if (![size.x, size.y, size.z].every((v) => Number.isFinite(v) && v > 1e-5))
    throw Error('Invalid asset bounds');
  const holder = new T.Group();
  holder.add(root);
  root.position.sub(new T.Vector3(center.x, b.min.y, center.z));
  holder.scale.set(1 / size.x, 1 / size.y, 1 / size.z);
  holder.updateMatrixWorld(true);
  return holder;
}
function texturesOf(root: Three.Object3D) {
  const textures = new Set<Three.Texture>();
  root.traverse((o) => {
    if (isMesh(o))
      for (const m of Array.isArray(o.material) ? o.material : [o.material])
        for (const v of Object.values(m)) if (isTexture(v)) textures.add(v);
  });
  return textures;
}
function disposeRoot(root: Three.Object3D) {
  const geos = new Set<Three.BufferGeometry>(),
    mats = new Set<Three.Material>();
  root.traverse((o) => {
    if (isMesh(o)) {
      geos.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) mats.add(m);
    }
  });
  for (const t of texturesOf(root)) t.dispose();
  for (const m of mats) m.dispose();
  for (const g of geos) g.dispose();
}
function capTexture(texture: Three.Texture, limit: number) {
  const source = texture.image as CanvasImageSource & { width: number; height: number };
  if (
    !source ||
    !source.width ||
    !source.height ||
    Math.max(source.width, source.height) <= limit ||
    typeof document === 'undefined'
  )
    return;
  const canvas = document.createElement('canvas'),
    s = limit / Math.max(source.width, source.height);
  canvas.width = Math.max(1, Math.round(source.width * s));
  canvas.height = Math.max(1, Math.round(source.height * s));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  texture.image = canvas;
  texture.needsUpdate = true;
}
/** Shared assets, bounded concurrent loading. Originals remain visible while
 * local GLBs load; missing or invalid assets never prevent editing. */
export function createAssetLibrary(
  T: typeof Three,
  { quality, onReady, load = null }: AssetOptions = {},
) {
  const cache = new Map<string, AssetEntry>(),
    queue: AssetTask[] = [];
  let running = 0,
    stopped = false;
  let loaderPromise:
    | Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTFLoader>
    | undefined;
  const loader = () =>
    (loaderPromise ??= Promise.all([
      import('../vendor/loaders/GLTFLoader.js') as Promise<
        Pick<typeof import('three/examples/jsm/loaders/GLTFLoader.js'), 'GLTFLoader'>
      >,
      import('../vendor/loaders/meshopt_decoder.module.js'),
      // The build compresses model geometry; plain models load the same way.
    ]).then(([{ GLTFLoader }, { MeshoptDecoder }]) =>
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    ));
  function pump() {
    while (!stopped && running < (quality?.concurrency || 2) && queue.length) {
      const task = queue.shift()!;
      running++;
      Promise.resolve()
        .then(async () => {
          const result = await (load
            ? load(task.spec)
            : loader().then((l) => l.loadAsync(local(task.spec.file))));
          const root = 'scene' in result ? result.scene : result;
          try {
            for (const tex of texturesOf(root)) capTexture(tex, quality?.textureSize || 512);
            // No lights or cameras from vendor assets can change the editor scene.
            const extras: Three.Object3D[] = [];
            root.traverse((n) => {
              if (('isLight' in n && n.isLight) || ('isCamera' in n && n.isCamera)) extras.push(n);
            });
            extras.forEach((n) => n.removeFromParent());
            const normalized = normalizeAsset(T, root, task.spec.rotation || 0);
            if (stopped) {
              disposeRoot(normalized);
              return null;
            }
            task.entry.root = normalized;
            return normalized;
          } catch (error) {
            disposeRoot(root);
            throw error;
          }
        })
        .then(
          (root) => {
            task.resolve(root);
            if (root) onReady?.(task.spec.file);
          },
          () => {
            task.entry.failed = true;
            task.resolve(null);
          },
        )
        .finally(() => {
          running--;
          pump();
        });
    }
  }
  function request(product: Pick<Product, 'id'>) {
    const spec = assetFor(product.id);
    if (!spec || stopped) return Promise.resolve(null);
    const cached = cache.get(cacheKey(spec));
    if (cached) return cached.promise;
    let resolve!: (root: Three.Group | null) => void;
    const promise = new Promise<Three.Group | null>((r) => (resolve = r)),
      entry: AssetEntry = { promise, root: null, failed: false };
    cache.set(cacheKey(spec), entry);
    queue.push({ spec, entry, resolve });
    pump();
    return promise;
  }
  function peek(product: Pick<Product, 'id'>) {
    const spec = assetFor(product.id);
    return spec ? cache.get(cacheKey(spec))?.root || null : null;
  }
  function instance(product: Product, o: Furniture) {
    const original = peek(product);
    if (!original) return null;
    const root = original.clone(true),
      materials: Three.Material[] = [],
      meshes: Three.Mesh[] = [],
      baseline = new T.Color(product.color),
      custom = new T.Color(o.color),
      profile = MATERIAL_PROFILES[o.material] || MATERIAL_PROFILES.paint;
    // The catalogue colour shows the model exactly as its author textured it.
    const unchanged = o.color.toLowerCase() === product.color.toLowerCase();
    const ratio = new T.Color(
      Math.min(2, custom.r / Math.max(0.06, baseline.r)),
      Math.min(2, custom.g / Math.max(0.06, baseline.g)),
      Math.min(2, custom.b / Math.max(0.06, baseline.b)),
    );
    root.traverse((n) => {
      if (!isMesh(n)) return;
      const apply = (m: Three.Material) => {
        const mat = m.clone();
        if ('color' in mat && mat.color instanceof T.Color && !unchanged) mat.color.multiply(ratio);
        if (o.material !== product.material) {
          if ('roughness' in mat) mat.roughness = profile.roughness;
          if ('metalness' in mat) mat.metalness = profile.metalness;
        }
        mat.userData.baseEmissive = isStandardMaterial(mat) ? mat.emissive.getHex() : 0;
        mat.userData.imported = true;
        materials.push(mat);
        return mat;
      };
      n.material = Array.isArray(n.material) ? n.material.map(apply) : apply(n.material);
      n.userData = { kind: 'furniture', id: o.id };
      n.castShadow = !(Array.isArray(n.material) ? n.material : [n.material]).some(
        (m) => m.transparent,
      );
      n.receiveShadow = true;
      meshes.push(n);
    });
    return { root, materials, meshes };
  }
  return {
    request,
    peek,
    instance,
    dispose() {
      stopped = true;
      for (const t of queue) t.resolve(null);
      queue.length = 0;
      for (const e of cache.values()) if (e.root) disposeRoot(e.root);
      cache.clear();
    },
  };
}
/** Lazily attach photographed detail maps, retaining the user-selected tint.
 * Each material owns its texture clones; shared images are disposed once. */
export function createDetailLibrary(T: typeof Three, { quality, onReady }: DetailOptions = {}) {
  const cache = new Map<string, Promise<DetailMaps>>(),
    loader = new T.TextureLoader();
  let stopped = false;
  function get(key: string) {
    if (cache.has(key)) return cache.get(key);
    const spec = REALISTIC_ASSETS.materials[key];
    if (!spec) return null;
    const result = Promise.all(
      (['albedo', 'normal', 'roughness'] as const).map(async (role) => {
        if (!spec[role]) return [role, null];
        try {
          const t = await loader.loadAsync(local(spec[role]));
          if (stopped) {
            t.dispose();
            return [role, null];
          }
          capTexture(t, quality?.textureSize || 512);
          t.colorSpace = role === 'albedo' ? T.SRGBColorSpace : T.NoColorSpace;
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.anisotropy = 4;
          return [role, t];
        } catch {
          return [role, null];
        }
      }),
    ).then((p) => Object.fromEntries(p) as DetailMaps);
    cache.set(key, result);
    return result;
  }
  function apply(
    material: Three.MeshStandardMaterial,
    key: string,
    color: Three.ColorRepresentation,
    repeat: [number, number] = [1, 1],
    disposeOld = false,
  ) {
    const promise = get(key);
    if (!promise) return;
    let alive = true;
    let owned: Three.Texture[] = [];
    material.addEventListener('dispose', () => {
      alive = false;
      owned.forEach((t) => t.dispose());
      owned = [];
    });
    promise
      .then((maps) => {
        if (!alive || stopped) return;
        for (const [role, field] of [
          ['albedo', 'map'],
          ['normal', 'normalMap'],
          ['roughness', 'roughnessMap'],
        ] as const) {
          if (!maps[role]) continue;
          const t = maps[role]!.clone();
          t.repeat.set(...repeat);
          t.needsUpdate = true;
          owned.push(t);
          if (field === 'map') {
            if (disposeOld) material.map?.dispose();
            material.color.set(color);
          }
          material[field] = t;
        }
        if (material.normalMap)
          material.normalScale.set(
            key === 'plaster' ? 0.18 : 0.55,
            key === 'plaster' ? 0.18 : 0.55,
          );
        material.needsUpdate = true;
        onReady?.();
      })
      .catch(() => {});
  }
  /** Surface relief only: the chosen paint colour stays exact. */
  function relief(material: Three.MeshStandardMaterial, key: string, repeat: [number, number]) {
    let alive = true,
      owned: Three.Texture | null = null;
    material.addEventListener('dispose', () => {
      alive = false;
      owned?.dispose();
    });
    void get(key)?.then((maps) => {
      if (!alive || stopped || !maps.normal) return;
      owned = maps.normal.clone();
      owned.repeat.set(...repeat);
      owned.needsUpdate = true;
      material.normalMap = owned;
      material.normalScale.set(0.22, 0.22);
      material.needsUpdate = true;
      onReady?.();
    });
  }
  return {
    apply,
    relief,
    ready: () => Promise.all([...cache.values()]),
    dispose() {
      stopped = true;
      for (const p of cache.values()) p.then((m) => Object.values(m).forEach((t) => t?.dispose()));
      cache.clear();
    },
  };
}
