import type * as Three from 'three';
import type { Product, Furniture } from '../domain/domain-types';
import type { RenderQuality, SceneOrigin } from './renderer-types';
import type { createAssetLibrary, createDetailLibrary } from './realistic-assets.mjs';
interface LayerOptions {
  assets?: ReturnType<typeof createAssetLibrary> | null;
  details?: ReturnType<typeof createDetailLibrary> | null;
  quality?: RenderQuality | null;
  onChange?: () => void;
}
interface ItemEntry {
  group: Three.Group;
  materials: Three.Material[];
  meshes: Three.Mesh[];
  key: string;
  imported?: boolean;
}
interface TextureEntry {
  map: Three.Texture | null;
  refs: number;
}
import { assetPreview } from './realistic-assets.mjs';
import { getProduct } from '../domain/furniture.mjs';
import { visualParts, furnitureFinish, isModular } from './furniture-visuals.mjs';
import { createFurnitureGeometries, mergePartGeometries } from './furniture-geometry.mjs';
import { materialTexture } from './textures.mjs';

/** Independent scene layer. Every product has one cached geometry per
 * material role, not one draw call and GPU allocation per decorative part. */
export function furnitureLayer(
  THREE: typeof Three,
  scene: Three.Scene,
  { assets = null, details = null, quality = null, onChange = () => {} }: LayerOptions = {},
) {
  const root = new THREE.Group(),
    items = new Map<string, ItemEntry>(),
    geos = createFurnitureGeometries(THREE),
    productGeos = new Map<string, Map<string, Three.BufferGeometry>>(),
    textures = new Map<string, TextureEntry>();
  scene.add(root);
  let visibleIds: Set<string> | null = null;
  function acquireMap(texture?: string | null) {
    if (!texture || typeof document === 'undefined') return null;
    let entry = textures.get(texture);
    if (!entry) {
      entry = { map: materialTexture(THREE, { material: texture, color: '#f2f2f2' }), refs: 0 };
      textures.set(texture, entry);
    }
    entry.refs++;
    return entry.map;
  }
  function releaseMap(texture?: string | null) {
    if (!texture) return;
    const entry = textures.get(texture);
    if (!entry) return;
    if (--entry.refs === 0) {
      entry.map?.dispose();
      textures.delete(texture);
    }
  }
  // Modular cabinets keep real board thickness, so each size has its own geometry.
  const sizeKey = (o: Furniture) => {
    const product = getProduct(o.product);
    return product && isModular(product)
      ? [o.product, o.width, o.depth, o.height].map(String).join('|')
      : o.product;
  };
  const itemKey = (o: Furniture) => [sizeKey(o), o.material, o.color].join('|');
  function geometryFor(product: Product, o: Furniture) {
    const key = sizeKey(o);
    if (!productGeos.has(key)) {
      const { width, depth, height } = o,
        modular = isModular(product),
        sized = modular ? { ...product, width, depth, height } : product;
      productGeos.set(
        key,
        mergePartGeometries(THREE, geos, visualParts(sized), modular ? sized : undefined),
      );
    }
    return productGeos.get(key)!;
  }
  function disposeMaterials(entry: ItemEntry) {
    for (const mat of entry.materials) {
      if (!mat.userData.imported) releaseMap(mat.userData.texture);
      mat.dispose();
    }
  }
  function disposeItem(entry: ItemEntry) {
    root.remove(entry.group);
    disposeMaterials(entry);
  }
  function make(o: Furniture) {
    const group = new THREE.Group(),
      materials: Three.Material[] = [],
      meshes: Three.Mesh[] = [],
      product = getProduct(o.product);
    if (!product) throw Error('Unknown furniture product: ' + o.product);
    for (const [role, geometry] of geometryFor(product, o)) {
      const finish = furnitureFinish(o, role),
        map = acquireMap(finish.texture);
      const physical =
        quality?.physical &&
        ['fabric', 'ceramic', 'leather', 'stone', 'wood'].includes(finish.finish);
      const Material = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
      const material = new Material({
        color: finish.color,
        map,
        roughness: finish.roughness,
        metalness: finish.metalness,
        transparent: finish.transparent,
        opacity: finish.transparent ? 0.38 : 1,
        depthWrite: !finish.transparent,
      });
      if (material instanceof THREE.MeshPhysicalMaterial) {
        if (finish.finish === 'fabric') {
          material.sheen = 0.7;
          material.sheenColor.set(finish.color);
          material.sheenRoughness = 0.7;
        } else {
          material.clearcoat =
            finish.finish === 'ceramic' ? 0.3 : finish.finish === 'stone' ? 0.24 : 0.12;
          material.clearcoatRoughness = finish.finish === 'stone' ? 0.24 : 0.4;
        }
      }
      if (finish.texture) details?.apply(material, finish.texture, finish.color);
      material.userData.texture = map ? finish.texture : null;
      // Luminous lamp diffusers without adding dozens of scene lights or GPU passes.
      material.userData.baseEmissive = role === 'bulb' ? 0xbe8a43 : 0;
      material.emissive.setHex(material.userData.baseEmissive);
      material.emissiveIntensity = role === 'bulb' ? 0.55 : 1;
      materials.push(material);
      const m = new THREE.Mesh(geometry, material);
      m.castShadow = !finish.transparent;
      m.receiveShadow = true;
      m.userData = { kind: 'furniture', id: o.id };
      group.add(m);
      meshes.push(m);
    }
    group.visible = !visibleIds || visibleIds.has(o.id);
    root.add(group);
    const entry: ItemEntry = {
      group,
      materials,
      meshes,
      key: itemKey(o),
    };
    const swap = () => {
      if (items.get(o.id) !== entry) return;
      const imported = assets?.instance(product, o);
      if (!imported) return;
      for (const m of entry.meshes) m.removeFromParent();
      disposeMaterials(entry);
      entry.group.add(imported.root);
      entry.imported = true;
      entry.materials = imported.materials;
      entry.meshes = imported.meshes;
      onChange();
    };
    assets?.request(product).then((model) => {
      if (model) swap();
    });
    return entry;
  }
  function position(entry: ItemEntry, o: Furniture, origin: SceneOrigin) {
    entry.group.position.set(
      (o.x - origin.x) / 1000,
      (o.elevation + 3) / 1000,
      (o.y - origin.z) / 1000,
    );
    entry.group.rotation.y = (-o.rotation * Math.PI) / 180;
    entry.group.scale.set(o.width / 1000, o.height / 1000, o.depth / 1000);
  }
  function sync(list: Furniture[], origin: SceneOrigin) {
    const ids = new Set(list.map((o) => o.id));
    for (const [id, e] of items)
      if (!ids.has(id)) {
        disposeItem(e);
        items.delete(id);
      }
    for (const o of list) {
      let e = items.get(o.id);
      const key = itemKey(o);
      if (e?.key !== key) {
        if (e) disposeItem(e);
        e = make(o);
        items.set(o.id, e);
      }
      position(e, o, origin);
    }
    // Product geometry is bounded by the current project, including after delete.
    const active = new Set(list.map(sizeKey));
    for (const [id, byRole] of productGeos)
      if (!active.has(id)) {
        for (const g of byRole.values()) g.dispose();
        productGeos.delete(id);
      }
  }
  return {
    sync,
    assetCount: () => [...items.values()].filter((e) => e.imported).length,
    pickables: () => [...items.values()].filter((e) => e.group.visible).flatMap((e) => e.meshes),
    preview: (o: Furniture, origin: SceneOrigin) => {
      const entry = items.get(o.id);
      if (entry) position(entry, o, origin);
    },
    setVisibleIds: (ids: string[] | null) => {
      visibleIds = ids ? new Set(ids) : null;
      for (const [id, e] of items) e.group.visible = !visibleIds || visibleIds.has(id);
    },
    dispose: () => {
      for (const e of items.values()) disposeItem(e);
      items.clear();
      for (const byRole of productGeos.values()) for (const g of byRole.values()) g.dispose();
      productGeos.clear();
      Object.values(geos).forEach((g) => g.dispose());
      scene.remove(root);
    },
  };
}
/** Offline, build-generated previews of the same model. */
export function furnitureThumbnail(product: Pick<Product, 'id'>) {
  return assetPreview(product.id) || './catalog/' + product.id + '.png';
}
