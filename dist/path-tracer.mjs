import {flattenScene} from './path-scene.mjs';
import {vertexShader,traceShader,displayShader} from './path-shaders.mjs';
const pause=()=>new Promise(r=>setTimeout(r,0));
const abort=()=>new DOMException('Rendering cancelled','AbortError');
function packed(T,data,max){
 const width=Math.min(2048,max,Math.max(1,Math.ceil(Math.sqrt(data.length/4)))),height=Math.max(1,Math.ceil(data.length/4/width));
 if(height>max)throw Error('Path-tracing texture exceeds device limits.');
 const a=new Float32Array(width*height*4);a.set(data);const t=new T.DataTexture(a,width,height,T.RGBAFormat,T.FloatType);
 t.minFilter=t.magFilter=T.NearestFilter;t.needsUpdate=true;return t;
}
function materialAtlas(T,list,max){
 const side=128,images=[...new Set(list.map(m=>m.map?.image).filter(i=>i&&i.width&&i.height))],cols=Math.max(1,Math.min(Math.floor(max/side),Math.ceil(Math.sqrt(images.length||1)))),rows=Math.max(1,Math.ceil(images.length/cols));
 if(rows*side>max)throw Error('Too many textures for the path-tracing material atlas.');
 // Square atlas so that both UV dimensions use the same normalized cell size.
 const dim=Math.max(cols,rows),size=dim*side,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,size,size);
 images.forEach((im,i)=>ctx.drawImage(im,(i%cols)*side,Math.floor(i/cols)*side,side,side));
 const tex=new T.CanvasTexture(canvas);tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;
 const data=new Float32Array(Math.max(1,list.length)*12);
 list.forEach((m,i)=>{
  const c=m.color||new T.Color('white'),at=images.indexOf(m.map?.image),o=i*12;
  data.set([c.r,c.g,c.b,m.roughness??.8,m.transparent?m.opacity:1,m.metalness??0,m.map?.repeat.x??1,m.map?.repeat.y??1,at<0?0:(at%cols)/dim,at<0?0:1-(Math.floor(at/cols)+1)/dim,at<0?0:1/dim,0],o);
 });
 return {tex,data};
}
/** Progressive GPU path tracing on a bounded framebuffer, with tiled work and
 * automatic cleanup. Each image gets its own BVH for the visible cutaway scene. */
export async function traceImage(T,renderer,scene,camera,policy,{light,sun,practicals,signal,onProgress,shouldFinish,denoise=true}={}){
 const owned=[],keep=x=>(owned.push(x),x),gl=renderer.getContext();let previousError=renderer.debug.onShaderError;
 const oldTarget=renderer.getRenderTarget(),oldScissor=renderer.getScissorTest(),oldViewport=renderer.getViewport(new T.Vector4()),oldScissorBox=renderer.getScissor(new T.Vector4()),autoClear=renderer.autoClear;
 try{
  if(signal?.aborted)throw abort();onProgress?.({phase:'Preparing geometry',sample:0,total:policy.samples});await pause();
  const data=flattenScene(T,scene);if(signal?.aborted)throw abort();
  const max=renderer.capabilities.maxTextureSize,tris=keep(packed(T,data.triangles,max)),nodes=keep(packed(T,data.nodes,max)),am=materialAtlas(T,data.materials,max),atlas=keep(am.tex),materials=keep(packed(T,am.data,max));
  const size=new T.Vector2(policy.traceWidth,policy.traceHeight),rt=()=>keep(new T.WebGLRenderTarget(size.x,size.y,{type:T.FloatType,depthBuffer:false,stencilBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter}));
  let read=rt(),write=rt();
  // Verify allocation rather than assuming an advertised extension works.
  for(const target of [read,write]){renderer.setRenderTarget(target);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Floating-point render target is not usable.');}
  camera.updateMatrixWorld(true);const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1),forward=camera.getWorldDirection(new T.Vector3());
  const points=practicals.children.slice(0,32),lights=Array.from({length:32},(_,i)=>{const l=points[i];return l?new T.Vector4(l.position.x,l.position.y,l.position.z,l.intensity):new T.Vector4();}),colors=Array.from({length:32},(_,i)=>{const l=points[i];return l?new T.Vector4(l.color.r,l.color.g,l.color.b,l.userData.radius||.25):new T.Vector4();});
  const U=v=>({value:v}),geo=keep(new T.PlaneGeometry(2,2)),screen=new T.Scene(),screenCamera=new T.Camera();
  const trace=keep(new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader,fragmentShader:traceShader,depthTest:false,depthWrite:false,uniforms:{
   triangles:U(tris),nodes:U(nodes),materials:U(materials),atlas:U(atlas),previous:U(read.texture),resolution:U(size),sampleIndex:U(0),triangleCount:U(data.count),lightCount:U(points.length),cameraPositionWorld:U(camera.position.clone()),cameraRight:U(right),cameraUp:U(up),cameraForward:U(forward),lens:U(Math.tan(camera.fov*Math.PI/360)),exposure:U(light.exposure),
   skyColor:U(new T.Color(light.sky)),groundColor:U(new T.Color(light.ground)),sunColor:U(new T.Color(light.sunColor)),sunDirection:U(sun.position.clone().normalize()),skyStrength:U(light.ambient*.8),sunStrength:U(light.sun),lights:U(lights),lightColors:U(colors)
  }}));
  const display=keep(new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader,fragmentShader:displayShader,depthTest:false,depthWrite:false,uniforms:{image:U(read.texture),outputSize:U(new T.Vector2(policy.width,policy.height)),exposure:U(light.exposure),denoise:U(denoise)}}));
  const mesh=new T.Mesh(geo,trace);mesh.frustumCulled=false;screen.add(mesh);
  renderer.debug.onShaderError=()=>{throw Error('Path-tracing shader is not supported on this device.');};
  renderer.autoClear=false;let completed=0;
  for(let sample=0;sample<policy.samples;sample++){
   mesh.material=trace;trace.uniforms.sampleIndex.value=sample;trace.uniforms.previous.value=read.texture;
   renderer.setRenderTarget(write);renderer.setViewport(0,0,size.x,size.y);renderer.setScissorTest(true);
   for(let y=0;y<size.y;y+=policy.tile)for(let x=0;x<size.x;x+=policy.tile){
    if(signal?.aborted)throw abort();if(gl.isContextLost())throw Error('Graphics context lost during path tracing.');
    if(completed&&shouldFinish?.())break;
    renderer.setScissor(x,y,Math.min(policy.tile,size.x-x),Math.min(policy.tile,size.y-y));renderer.render(screen,screenCamera);await pause();
   }
   if(completed&&shouldFinish?.())break;
   [read,write]=[write,read];completed++;
   renderer.setRenderTarget(null);renderer.setScissorTest(false);renderer.setViewport(0,0,policy.width,policy.height);mesh.material=display;display.uniforms.image.value=read.texture;
   renderer.render(screen,screenCamera);onProgress?.({phase:'Tracing light',sample:completed,total:policy.samples,canvas:renderer.domElement});await pause();
   if(shouldFinish?.())break;
  }
  mesh.material=display;display.uniforms.image.value=read.texture;renderer.setRenderTarget(null);renderer.setScissorTest(false);renderer.setViewport(0,0,policy.width,policy.height);renderer.render(screen,screenCamera);
  if(gl.isContextLost())throw Error('Graphics context lost during image generation.');
  return await new Promise((resolve,reject)=>renderer.domElement.toBlob(b=>b&&b.size?resolve(b):reject(Error('Could not encode traced image.')),'image/png'));
 }finally{
  renderer.debug.onShaderError=previousError;renderer.setRenderTarget(oldTarget);renderer.setViewport(oldViewport);renderer.setScissor(oldScissorBox);renderer.setScissorTest(oldScissor);renderer.autoClear=autoClear;
  for(const r of owned.reverse())r.dispose();
 }
}
