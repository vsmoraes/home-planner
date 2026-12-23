/** Optional bounded desktop ambient-occlusion pass. Imported only in Photo Studio. */
export async function makePhotoAO(renderer,scene,camera,width,height){
 if(!renderer.capabilities.isWebGL2||!renderer.extensions.has('EXT_color_buffer_float'))return null;
 const [{EffectComposer},{RenderPass},{GTAOPass},{OutputPass}]=await Promise.all([
 import('./vendor/postprocessing/EffectComposer.js'),import('./vendor/postprocessing/RenderPass.js'),import('./vendor/postprocessing/GTAOPass.js'),import('./vendor/postprocessing/OutputPass.js')]);
 let composer,ao,output;try{
 composer=new EffectComposer(renderer);composer.setSize(width,height);
 const scale=Math.min(1,768/Math.max(width,height));ao=new GTAOPass(scene,camera,Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale)));ao.updateGtaoMaterial({radius:.45,distanceExponent:1.2,thickness:.65,samples:12});ao.blendIntensity=.72;
 output=new OutputPass();composer.addPass(new RenderPass(scene,camera));composer.addPass(ao);composer.addPass(output);ao.setSize(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale)));
 return {render:()=>composer.render(),dispose(){ao.dispose();output.dispose();composer.dispose();renderer.setRenderTarget(null);}};
 }catch(e){ao?.dispose();output?.dispose();composer?.dispose();renderer.setRenderTarget(null);throw e;}
}
