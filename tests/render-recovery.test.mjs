import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {rendererLease} from '../dist/render-lease.mjs';
import {capabilityReport,renderPolicy} from '../dist/render-capabilities.mjs';
import {RENDER_QUALITIES} from '../dist/render-plan.mjs';
import {readFile} from 'node:fs/promises';
test('renderer lease restores size, pixel ratio, viewport, scissor, tone and shadow state exactly once',()=>{
 const state={size:new T.Vector2(800,600),ratio:2,target:null,viewport:new T.Vector4(0,0,800,600),scissor:new T.Vector4(0,0,400,300),scissorTest:true};let disposedLists=0;
 const r={toneMapping:T.NoToneMapping,toneMappingExposure:1,outputColorSpace:T.SRGBColorSpace,shadowMap:{enabled:false,type:T.BasicShadowMap},autoClear:false,
  getSize:v=>v.copy(state.size),getPixelRatio:()=>state.ratio,getRenderTarget:()=>state.target,getViewport:v=>v.copy(state.viewport),getScissor:v=>v.copy(state.scissor),getScissorTest:()=>state.scissorTest,
  setPixelRatio:v=>state.ratio=v,setSize:(w,h)=>state.size.set(w,h),setRenderTarget:t=>state.target=t,setViewport:v=>state.viewport.copy(v),setScissor:v=>state.scissor.copy(v),setScissorTest:v=>state.scissorTest=v,renderLists:{dispose(){disposedLists++;}}};
 const lease=rendererLease(T,r);lease.configure(1920,1080,1.3);
 assert.deepEqual(state.size.toArray(),[1920,1080]);assert.equal(state.ratio,1);assert.equal(r.shadowMap.enabled,true);
 lease.release();lease.release();assert.deepEqual(state.size.toArray(),[800,600]);assert.equal(state.ratio,2);assert.equal(state.scissorTest,true);assert.equal(r.shadowMap.enabled,false);assert.equal(r.toneMapping,T.NoToneMapping);assert.equal(r.toneMappingExposure,1);assert.equal(r.autoClear,false);assert.equal(disposedLists,1);
});
test('all output modes are native-resolution and automatic never activates experimental path tracing',()=>{
 const fake={MAX_TEXTURE_SIZE:1,MAX_RENDERBUFFER_SIZE:2,texStorage2D(){},getExtension(){return {};},getParameter(){return 8192;},isContextLost(){return false;}};
 for(const mobile of [false,true])for(const mode of ['auto','standard','enhanced','photo'])for(const q of Object.values(RENDER_QUALITIES)){
  const p=renderPolicy(capabilityReport(fake,{mobile}),mode,q,128);assert.notEqual(p.mode,'photo');assert.equal(p.width,p.traceWidth);assert.equal(p.height,p.traceHeight);assert.ok(p.height<=(mobile?1080:q.height));
 }
 assert.equal(capabilityReport({...fake,isContextLost:()=>true}).webgl,false);
});
test('export does not create or lose a second WebGL context, editor is paused and recovery is available',async()=>{
 const read=p=>readFile(new URL('../dist/'+p,import.meta.url),'utf8');
 const [engine,viewer,app,html,ui]=await Promise.all(['render-engine.mjs','view3d.mjs','app.mjs','index.html','render-ui.mjs'].map(read));
 assert.doesNotMatch(engine,/new T\.WebGLRenderer|forceContextLoss|import\('\.\/path-tracer/);
 assert.match(viewer,/exporting=true;if\(frame\)/);assert.match(viewer,/canvas\.addEventListener\('webglcontextlost'/);assert.match(viewer,/canvas\.addEventListener\('webglcontextrestored'/);
 assert.match(app,/home-planner\.graphics-recovery\.0\.6\.5/);assert.match(html,/id="three-retry"/);assert.match(html,/value="photo" disabled/);
 assert.match(ui,/if\(closeRequested\).*dialog\.close\(\)/);
});
