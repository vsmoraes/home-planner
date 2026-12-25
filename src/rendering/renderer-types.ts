import type * as Three from 'three';

export interface RenderQuality {
  name: string;
  textureSize: number;
  concurrency: number;
  physical: boolean;
  shadows?: boolean;
  shadowSize?: number;
  pixelRatio?: number;
}
export interface SceneOrigin {
  x: number;
  z: number;
}
export function isMesh(
  object: Three.Object3D,
): object is Three.Mesh<Three.BufferGeometry, Three.Material | Three.Material[]> {
  return 'isMesh' in object && object.isMesh === true;
}
export function isTexture(value: unknown): value is Three.Texture {
  return (
    typeof value === 'object' && value !== null && 'isTexture' in value && value.isTexture === true
  );
}
export function isStandardMaterial(value: Three.Material): value is Three.MeshStandardMaterial {
  return 'isMeshStandardMaterial' in value && value.isMeshStandardMaterial === true;
}
