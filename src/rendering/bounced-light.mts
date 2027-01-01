import type * as Three from 'three';
import type { LightJob } from './light-worker.mjs';
import type { LightScene, LightVolume } from '../domain/light-volume.mjs';
/** Replaces the constant ambient term of every standard material with light
 * looked up in the baked volume. Nothing is baked per object, so furniture can
 * move while the previous result stays on screen. */
export function createBouncedLight(
  T: typeof Three,
  {
    rays = 128,
    spacing = 0.3,
    onReady = () => {},
  }: { rays?: number; spacing?: number; onReady?: (ms: number, draft: boolean) => void } = {},
) {
  const uniforms = {
    giOn: { value: 0 },
    giR: { value: null as Three.Data3DTexture | null },
    giG: { value: null as Three.Data3DTexture | null },
    giB: { value: null as Three.Data3DTexture | null },
    giMin: { value: new T.Vector3() },
    giSize: { value: new T.Vector3(1, 1, 1) },
    giCell: { value: new T.Vector3(1, 1, 1) },
  };
  const patched = new WeakSet<Three.Material>();
  let worker: Worker | null = null,
    request = 0,
    timer: ReturnType<typeof setTimeout> | undefined,
    wanted = '',
    volume: LightVolume | null = null;
  function patch(material: Three.Material) {
    if (patched.has(material) || !('isMeshStandardMaterial' in material)) return;
    patched.add(material);
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGiPosition;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvGiPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vGiPosition;
          uniform float giOn;
          uniform highp sampler3D giR, giG, giB;
          uniform vec3 giMin, giSize, giCell;
          float giLight(vec4 v, vec3 n) {
            float len = length(v.yzw);
            if (v.x <= 0.0 || len < 1e-5) return max(v.x, 0.0);
            float ratio = min(0.98, len / (2.0 * v.x));
            float q = max(0.0, 0.5 + 0.5 * dot(v.yzw, n) / len);
            float p = 1.0 + 2.0 * ratio, a = (1.0 - ratio) / (1.0 + ratio);
            return v.x * (a + (1.0 - a) * (p + 1.0) * pow(q, p));
          }`,
        )
        .replace(
          '#include <lights_fragment_maps>',
          `#include <lights_fragment_maps>
          if (giOn > 0.5) {
            vec3 giN = inverseTransformDirection(geometryNormal, viewMatrix);
            vec3 giFace = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), viewMatrix);
            vec3 giUv = (vGiPosition + giFace * giCell * 0.6 - giMin) / giSize;
            vec4 r = texture(giR, giUv), g = texture(giG, giUv), b = texture(giB, giUv);
            irradiance = vec3(giLight(r, giN), giLight(g, giN), giLight(b, giN));
            float giSeen = clamp(dot(vec3(r.x, g.x, b.x), vec3(0.2126, 0.7152, 0.0722)) / 2.4, 0.0, 1.6);
            iblIrradiance = vec3(0.0);
            radiance *= giSeen;
            #ifdef USE_CLEARCOAT
              clearcoatRadiance *= giSeen;
            #endif
          }`,
        );
    };
    material.customProgramCacheKey = () => 'bounced-light';
    material.needsUpdate = true;
  }
  function texture(data: Float32Array, [x, y, z]: number[]) {
    const half = new Uint16Array(data.length);
    for (let i = 0; i < data.length; i++) half[i] = T.DataUtils.toHalfFloat(data[i]);
    const t = new T.Data3DTexture(half, x, y, z);
    t.format = T.RGBAFormat;
    t.type = T.HalfFloatType;
    t.minFilter = t.magFilter = T.LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = T.ClampToEdgeWrapping;
    t.needsUpdate = true;
    return t;
  }
  function free() {
    for (const u of [uniforms.giR, uniforms.giG, uniforms.giB]) {
      u.value?.dispose();
      u.value = null;
    }
  }
  return {
    patch(root: Three.Object3D) {
      root.traverse((o) => {
        if (!('material' in o)) return;
        for (const m of [o.material].flat() as Three.Material[]) patch(m);
      });
    },
    request(scene: LightScene) {
      const key = JSON.stringify(scene);
      if (key === wanted) return;
      wanted = key;
      const id = ++request;
      clearTimeout(timer);
      // Dragging the sun or an object asks many times: only the last one counts.
      timer = setTimeout(() => {
        worker?.terminate();
        worker = new Worker(new URL('./light-worker.mts', import.meta.url), { type: 'module' });
        worker.onmessage = ({
          data,
        }: MessageEvent<{
          id: number;
          volume: LightVolume | null;
          ms: number;
          draft: boolean;
        }>) => {
          if (data.id !== request) return;
          free();
          volume = data.volume;
          if (volume) {
            const { channels, size, min, cell } = volume;
            [uniforms.giR, uniforms.giG, uniforms.giB].forEach(
              (u, i) => (u.value = texture(channels[i], size)),
            );
            uniforms.giMin.value.set(...min);
            uniforms.giCell.value.set(...cell);
            uniforms.giSize.value.set(size[0] * cell[0], size[1] * cell[1], size[2] * cell[2]);
          }
          uniforms.giOn.value = volume ? 1 : 0;
          onReady(data.ms, data.draft);
        };
        worker.postMessage({ id, scene, rays, spacing } satisfies LightJob);
      }, 120);
    },
    active: () => uniforms.giOn.value > 0,
    volume: () => volume,
    dispose() {
      clearTimeout(timer);
      request++;
      worker?.terminate();
      free();
    },
  };
}
