import {verifyTraceGeometry} from './photo-geometry.mjs';
import {PathTracingRenderer,PathTracingSceneGenerator,GradientEquirectTexture} from './vendor/photo-pathtracer.js';
import {createPhotoDenoiser} from './photo-denoise.mjs';
import {geometryBudget,rayBudget} from './photo-ray-budget.mjs';
/** True multi-bounce Monte Carlo path tracing. No raster image fallback. */
export function raySupport(renderer){
 return !!renderer.capabilities.isWebGL2&&renderer.extensions.has('EXT_color_buffer_float')&&renderer.extensions.has('EXT_float_blend');
}
export async function makeRayPhoto(T,renderer,scene,camera,width,height,profile,{cancelled=()=>false}={}){
 const budget=rayBudget(profile);if(!raySupport(renderer))throw Error('Path tracing is not supported on this device.');
 const gl=renderer.getContext(),cap={size:gl.getParameter(gl.MAX_TEXTURE_SIZE),layers:gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS)};
 const textures=new Map(),materials=new Set();let triangles=0;
 scene.updateMatrixWorld(true);scene.traverseVisible(o=>{if(!o.isMesh)return;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.set(v.source.uuid+':'+v.colorSpace,v);}});
 const dimension=geometryBudget({triangles,textures:textures.size},budget,cap);if(!dimension||materials.size>cap.size)throw Error('Scene exceeds the safe rendering budget. Select an individual room.');
 let tracer,generated,background,denoiser,disposed=false;
 function dispose(){if(disposed)return;disposed=true;denoiser?.dispose();if(tracer){const m=tracer.material;for(const key of ['bvh','attributesArray','materialIndexAttribute','materials','textures','lights','iesProfiles','envMapInfo','stratifiedTexture','stratifiedOffsetTexture']){m[key]?.disposeTarget?.();m[key]?.dispose?.();}m.dispose();tracer._blendQuad?.material?.dispose();tracer.dispose();}background?.dispose();generated?.geometry?.dispose();renderer.setRenderTarget(null);}
 try{
 const gen=new PathTracingSceneGenerator(scene);gen.bvhOptions={maxLeafTris:4};generated=gen.generate();const verifiedRays=verifyTraceGeometry(T,scene,camera,generated);
 if(cancelled())throw Error('Render cancelled');
 tracer=new PathTracingRenderer(renderer);const compileCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 // Compile synchronously with a camera: queued compileAsync polling can outlive cancellation.
 tracer.compileMaterial=function(){renderer.compile(this._fsQuad._mesh,compileCamera);return Promise.resolve();};
 tracer.tiles.set(profile.name==='desktop'?2:3,profile.name==='desktop'?2:3);tracer.stableNoise=true;tracer.alpha=false;
 const material=tracer.material;material.bounces=budget.bounces;material.transmissiveBounces=4;material.filterGlossyFactor=.6;material.setDefine('FEATURE_MIS',1);
 const {geometry,bvh}=generated;material.bvh.updateFrom(bvh);material.attributesArray.updateFrom(geometry.attributes.normal,geometry.attributes.tangent,geometry.attributes.uv,geometry.attributes.color);material.materialIndexAttribute.updateFrom(geometry.attributes.materialIndex);
 const maps=[...textures.values()].sort((a,b)=>a.uuid<b.uuid?-1:a.uuid>b.uuid?1:0);
 material.textures.setTextures(renderer,maps,dimension,dimension);material.materials.updateFrom(generated.materials,maps);
 material.lights.updateFrom(generated.lights,generated.iesTextures);material.iesProfiles.setTextures(renderer,generated.iesTextures);
 background=new GradientEquirectTexture(32);background.topColor.set(scene.background||0xc4d8e8);background.bottomColor.set(scene.background||0xe6d6c1);background.update();material.backgroundMap=background;material.backgroundAlpha=1;
 material.envMapInfo.updateFrom(scene.environment||background);material.environmentIntensity=scene.environmentIntensity??.6;
 camera.updateMatrixWorld(true);tracer.setCamera(camera);tracer.setSize(width,height);tracer.reset();
 denoiser=createPhotoDenoiser(T,renderer,scene,camera,width,height);
 return {get samples(){return tracer.samples;},get compiling(){return tracer.isCompiling;},step(){tracer.update();},draw(denoise=true){denoiser.draw(tracer.target.texture,denoise,tracer.samples);},stats:{triangles,textures:textures.size,textureSize:dimension,bounces:budget.bounces,verifiedRays},dispose};
 }catch(e){dispose();throw e;}
}
