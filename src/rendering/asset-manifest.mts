import type { AssetManifest } from '../domain/domain-types';
import { registry } from '../catalog/generated.mjs';
export const REALISTIC_ASSETS: AssetManifest = Object.freeze({
  license: 'CC0-1.0',
  source: 'https://polyhaven.com/license',
  models: registry.models,
  materials: {
    oak: {
      source: 'oak_wood_planks',
      albedo: 'oak-albedo.jpg',
      normal: 'oak-normal.jpg',
      roughness: 'oak-roughness.jpg',
    },
    woodgrain: {
      source: 'oak_veneer_01',
      albedo: 'woodgrain-albedo.jpg',
      normal: 'woodgrain-normal.jpg',
      roughness: 'woodgrain-roughness.jpg',
    },
    weave: {
      source: 'rough_linen',
      albedo: 'weave-albedo.jpg',
      normal: 'weave-normal.jpg',
      roughness: 'weave-roughness.jpg',
    },
    marble: {
      source: 'marble_01',
      albedo: 'marble-albedo.jpg',
      normal: 'marble-normal.jpg',
      roughness: 'marble-roughness.jpg',
    },
    tile: {
      source: 'large_grey_tiles',
      albedo: 'tile-albedo.jpg',
      normal: 'tile-normal.jpg',
      roughness: 'tile-roughness.jpg',
    },
    leather: {
      source: 'leather_white',
      albedo: 'leather-albedo.jpg',
      normal: 'leather-normal.jpg',
      roughness: 'leather-roughness.jpg',
    },
    carpet: {
      source: 'dirty_carpet',
      albedo: 'carpet-albedo.jpg',
      normal: 'carpet-normal.jpg',
      roughness: 'carpet-roughness.jpg',
    },
    plaster: {
      source: 'white_plaster_02',
      albedo: 'plaster-albedo.jpg',
      normal: 'plaster-normal.jpg',
      roughness: 'plaster-roughness.jpg',
    },
    concrete: {
      source: 'smooth_concrete_floor',
      albedo: 'concrete-albedo.jpg',
      normal: 'concrete-normal.jpg',
      roughness: 'concrete-roughness.jpg',
    },
  },
  environment: 'studio.hdr',
});
