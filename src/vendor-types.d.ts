/** Version-aligned declarations for generated local vendor modules.
 * Runtime sources are copied from the exact npm lockfile and patched by prepare-vendor.
 * The path tracer's undocumented renderer API has a separate explicit adapter in photo-ray.mts.
 */
declare module '*vendor/OrbitControls.js' {
  export { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
}
declare module '*vendor/loaders/GLTFLoader.js' {
  export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
}
declare module '*vendor/loaders/RGBELoader.js' {
  export { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
}
declare module '*vendor/postprocessing/Pass.js' {
  export { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
}
declare module '*vendor/postprocessing/EffectComposer.js' {
  export { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
}
declare module '*vendor/postprocessing/RenderPass.js' {
  export { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
}
declare module '*vendor/postprocessing/GTAOPass.js' {
  export { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
}
declare module '*vendor/postprocessing/OutputPass.js' {
  export { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
}
declare module '*vendor/photo-pathtracer.js' {
  export const PathTracingRenderer: unknown;
  export { PathTracingSceneGenerator, GradientEquirectTexture } from 'three-gpu-pathtracer';
}
