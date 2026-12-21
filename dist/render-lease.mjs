/** Temporarily borrow the editor renderer without creating a second GPU context.
 * All renderer state modified by export is restored even on error or cancellation.
 * The editor must pause its animation frames before taking this lease. */
export function rendererLease(T,renderer){
 const state={size:renderer.getSize(new T.Vector2()),ratio:renderer.getPixelRatio(),target:renderer.getRenderTarget(),viewport:renderer.getViewport(new T.Vector4()),scissor:renderer.getScissor(new T.Vector4()),scissorTest:renderer.getScissorTest(),toneMapping:renderer.toneMapping,exposure:renderer.toneMappingExposure,colorSpace:renderer.outputColorSpace,shadow:renderer.shadowMap.enabled,shadowType:renderer.shadowMap.type,autoClear:renderer.autoClear};
 let released=false;
 return {
  configure(width,height,exposure){
   renderer.setRenderTarget(null);renderer.setPixelRatio(1);renderer.setSize(width,height,false);
   renderer.setScissorTest(false);renderer.autoClear=true;
   renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=exposure;
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  },
  release(){
   if(released)return;released=true;
   renderer.toneMapping=state.toneMapping;renderer.toneMappingExposure=state.exposure;renderer.outputColorSpace=state.colorSpace;
   renderer.shadowMap.enabled=state.shadow;renderer.shadowMap.type=state.shadowType;renderer.autoClear=state.autoClear;
   renderer.setPixelRatio(state.ratio);renderer.setSize(state.size.x,state.size.y,false);
   renderer.setRenderTarget(state.target);renderer.setViewport(state.viewport);renderer.setScissor(state.scissor);renderer.setScissorTest(state.scissorTest);
   renderer.renderLists?.dispose();
  }
 };
}
