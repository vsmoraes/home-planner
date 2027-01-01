import type { AssetManifest } from '../domain/domain-types';
import { registry } from '../catalog/generated.mjs';
export const REALISTIC_ASSETS: AssetManifest = Object.freeze({
  license: 'CC0-1.0',
  source: 'https://polyhaven.com/license',
  models: registry.models,
  materials: {
    oak: {
      source: 'oak_wood_planks',
      albedo: 'oak-albedo.webp',
      normal: 'oak-normal.webp',
      roughness: 'oak-roughness.webp',
    },
    woodgrain: {
      source: 'oak_veneer_01',
      albedo: 'woodgrain-albedo.webp',
      normal: 'woodgrain-normal.webp',
      roughness: 'woodgrain-roughness.webp',
    },
    weave: {
      source: 'rough_linen',
      albedo: 'weave-albedo.webp',
      normal: 'weave-normal.webp',
      roughness: 'weave-roughness.webp',
    },
    marble: {
      source: 'marble_01',
      albedo: 'marble-albedo.webp',
      normal: 'marble-normal.webp',
      roughness: 'marble-roughness.webp',
    },
    tile: {
      source: 'large_grey_tiles',
      albedo: 'tile-albedo.webp',
      normal: 'tile-normal.webp',
      roughness: 'tile-roughness.webp',
    },
    leather: {
      source: 'leather_white',
      albedo: 'leather-albedo.webp',
      normal: 'leather-normal.webp',
      roughness: 'leather-roughness.webp',
    },
    carpet: {
      source: 'dirty_carpet',
      albedo: 'carpet-albedo.webp',
      normal: 'carpet-normal.webp',
      roughness: 'carpet-roughness.webp',
    },
    plaster: {
      source: 'white_plaster_02',
      albedo: 'plaster-albedo.webp',
      normal: 'plaster-normal.webp',
      roughness: 'plaster-roughness.webp',
    },
    concrete: {
      source: 'smooth_concrete_floor',
      albedo: 'concrete-albedo.webp',
      normal: 'concrete-normal.webp',
      roughness: 'concrete-roughness.webp',
    },
  },
  environment: 'studio.hdr',
});
