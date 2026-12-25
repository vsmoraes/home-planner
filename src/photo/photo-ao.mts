import type * as Three from 'three';
/** Optional bounded desktop ambient-occlusion pass. Imported only in Photo Studio. */
export async function makePhotoAO(
  renderer: Three.WebGLRenderer,
  scene: Three.Scene,
  camera: Three.Camera,
  width: number,
  height: number,
) {
  if (!renderer.capabilities.isWebGL2 || !renderer.extensions.has('EXT_color_buffer_float'))
    return null;
  const [{ EffectComposer }, { RenderPass }, { GTAOPass }, { OutputPass }] = await Promise.all([
    import('../vendor/postprocessing/EffectComposer.js') as Promise<
      Pick<typeof import('three/examples/jsm/postprocessing/EffectComposer.js'), 'EffectComposer'>
    >,
    import('../vendor/postprocessing/RenderPass.js') as Promise<
      Pick<typeof import('three/examples/jsm/postprocessing/RenderPass.js'), 'RenderPass'>
    >,
    import('../vendor/postprocessing/GTAOPass.js') as Promise<
      Pick<typeof import('three/examples/jsm/postprocessing/GTAOPass.js'), 'GTAOPass'>
    >,
    import('../vendor/postprocessing/OutputPass.js') as Promise<
      Pick<typeof import('three/examples/jsm/postprocessing/OutputPass.js'), 'OutputPass'>
    >,
  ]);
  let composer: InstanceType<typeof EffectComposer> | undefined,
    ao: InstanceType<typeof GTAOPass> | undefined,
    output: InstanceType<typeof OutputPass> | undefined;
  try {
    composer = new EffectComposer(renderer);
    composer.setSize(width, height);
    const scale = Math.min(1, 768 / Math.max(width, height));
    ao = new GTAOPass(
      scene,
      camera,
      Math.max(1, Math.round(width * scale)),
      Math.max(1, Math.round(height * scale)),
    );
    ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.2, thickness: 0.65, samples: 12 });
    ao.blendIntensity = 0.72;
    output = new OutputPass();
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(ao);
    composer.addPass(output);
    ao.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
    return {
      render: () => composer!.render(),
      dispose() {
        ao!.dispose();
        output!.dispose();
        composer!.dispose();
        renderer.setRenderTarget(null);
      },
    };
  } catch (e) {
    ao?.dispose();
    output?.dispose();
    composer?.dispose();
    renderer.setRenderTarget(null);
    throw e;
  }
}
