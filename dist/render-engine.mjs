import {capabilityReport,renderPolicy} from './render-capabilities.mjs';
import {pbrFinish} from './render-details.mjs';
import {furnitureLayer} from './furniture-view.mjs';
import {materialTexture} from './textures.mjs';
import {cutawayWalls,hiddenWalls} from './cutaway.mjs';
import {detectRooms,containsPoint} from './interior.mjs';
import {at} from './model.mjs';
import {LIGHT_SCENARIOS,RENDER_QUALITIES} from './render-plan.mjs';

/** A short-lived export renderer. Never edits the live scene, project or camera. */
export function createRenderSession(T,{architecture,origin,level,quality='high',lighting='day',mode='auto',samples=24,lampPower=100,temperature=3000,denoise=true,capabilities}){
 const q=RENDER_QUALITIES[quality],preset=LIGHT_SCENARIOS[lighting],light=preset&&{...preset,lamp:(preset.lamp||10)*Math.max(0,Math.min(2,lampPower/100))};
 if(!q||!light)throw Error('Invalid render settings.');
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 const owned=new Set(),scene=new T.Scene();let furniture,environment,disposed=false,policy,sun,practicals;
 function dispose(){if(disposed)return;disposed=true;furniture?.dispose();for(const r of owned)r.dispose();environment?.dispose();sun?.shadow?.map?.dispose();for(const l of practicals?.children||[])l.shadow?.map?.dispose();renderer.dispose();renderer.forceContextLoss();}
 try{
  const gl=renderer.getContext();
  policy=renderPolicy(capabilityReport(gl,capabilities||{}),mode,q,samples);
  if(policy.mode==='unavailable')throw Error(policy.reason);
  renderer.setPixelRatio(1);renderer.setSize(policy.width,policy.height,false);
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=light.exposure;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  scene.background=new T.Color(light.background);
  // A small local studio environment supplies soft reflections without downloads.
  const source=document.createElement('canvas');source.width=512;source.height=256;const ctx=source.getContext('2d');
  const gradient=ctx.createLinearGradient(0,0,0,256);gradient.addColorStop(0,'#faf5e8');gradient.addColorStop(.5,'#bfc9d3');gradient.addColorStop(1,'#655d55');ctx.fillStyle=gradient;ctx.fillRect(0,0,512,256);
  ctx.fillStyle='#ffffff';ctx.fillRect(56,35,100,65);ctx.fillStyle='#e9e2d4';ctx.fillRect(310,52,75,90);
  const texture=new T.CanvasTexture(source);texture.colorSpace=T.SRGBColorSpace;texture.mapping=T.EquirectangularReflectionMapping;
  const pmrem=new T.PMREMGenerator(renderer);try{environment=pmrem.fromEquirectangular(texture);scene.environment=environment.texture;}finally{texture.dispose();pmrem.dispose();}
  const arch=architecture.clone(true),remove=[],copies=new Map();
  function copy(m){
   if(copies.has(m))return copies.get(m);
   const c=m.clone();owned.add(c);copies.set(m,c);c.emissive?.setHex(0);c.envMapIntensity=light.environment;
   const f=m.userData.renderFinish;
   if(f&&policy.mode!=='standard'){const pbr=pbrFinish(f.material);c.roughness=pbr.roughness;c.metalness=pbr.metalness;c.bumpScale=pbr.bump;}
   if(f&&m.map){const map=materialTexture(T,f,f.wall,{detail:q.detail});map.repeat.set(f.repeatX,f.repeatY);owned.add(map);c.map=map;c.bumpMap=map;c.bumpScale=policy.mode==='standard'?.001:pbrFinish(f.material).bump;}
   return c;
  }
  arch.traverse(o=>{if(o.isGridHelper||o.userData.proxy){remove.push(o);return;}if(o.isMesh){o.visible=true;o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);o.castShadow=o.userData.kind!=='floor'&&(Array.isArray(o.material)||!o.material.transparent);o.receiveShadow=true;}});
  remove.forEach(o=>o.removeFromParent());scene.add(arch);
  furniture=furnitureLayer(T,scene,{detail:q.detail&&policy.mode!=='photo',refinements:policy.mode!=='standard',exportMode:true});furniture.sync(level.furniture||[],origin);
  const rooms=detectRooms(level),cutaway=cutawayWalls(level.walls,rooms,origin),ceilings=[];
  const xyz=p=>new T.Vector3((p[0]-origin.x)/1000,p[1]/1000,(p[2]-origin.z)/1000);
  const ceilingMat=new T.MeshStandardMaterial({color:0xf6f2e7,roughness:.9,side:T.DoubleSide});owned.add(ceilingMat);
  for(const r of rooms){
   const h=Math.min(...r.walls.map(s=>level.walls.find(w=>w.id===s.wallId)?.height||2700));
   const shape=new T.Shape(r.points.map(p=>new T.Vector2((p.x-origin.x)/1000,-(p.y-origin.z)/1000)));
   const geo=new T.ShapeGeometry(shape);owned.add(geo);const m=new T.Mesh(geo,ceilingMat);m.rotation.x=-Math.PI/2;m.position.y=h/1000;m.receiveShadow=true;m.castShadow=policy.mode!=='standard';scene.add(m);ceilings.push(m);
  }
  scene.add(new T.HemisphereLight(light.sky,light.ground,light.ambient));
  const box=new T.Box3().setFromObject(arch),size=box.getSize(new T.Vector3()),extent=Math.max(4,size.length()||10);
  sun=new T.DirectionalLight(light.sunColor,light.sun);sun.position.set(extent*.65,extent*(lighting==='evening'?.30:.85),-extent*.45);sun.castShadow=true;
  const s=sun.shadow;s.mapSize.set(q.shadowSize,q.shadowSize);s.camera.left=s.camera.bottom=-extent*.65;s.camera.right=s.camera.top=extent*.65;s.camera.near=.1;s.camera.far=extent*3;s.bias=-.0002;s.normalBias=.018;scene.add(sun);
  const fill=new T.DirectionalLight(light.sky,light.fill);fill.position.set(-5,5,7);scene.add(fill);
  practicals=new T.Group();scene.add(practicals);
  function point(color,intensity,x,y,z,distance,radius=.25){const l=new T.PointLight(color,intensity,distance,2);l.position.copy(xyz([x,y,z]));l.userData.radius=radius;practicals.add(l);return l;}
  // Contact gradient for raster modes only, underneath existing grounded items.
  const contact=new T.Group();scene.add(contact);
  if(policy.mode!=='standard'){
   const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,8,32,32,32);g.addColorStop(0,'rgba(40,34,25,.35)');g.addColorStop(1,'rgba(40,34,25,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
   const tex=new T.CanvasTexture(c),mat=new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.65,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),geo=new T.PlaneGeometry(1,1);owned.add(tex);owned.add(mat);owned.add(geo);
   for(const o of (level.furniture||[]).filter(o=>o.elevation<30)){const m=new T.Mesh(geo,mat);m.userData.rasterOnly=true;m.rotation.x=-Math.PI/2;m.rotation.z=o.rotation*Math.PI/180;m.position.copy(xyz([o.x,5,o.y]));m.scale.set(o.width/1000*1.12,o.depth/1000*1.12,1);contact.add(m);}
  }
  // Approximate correlated color temperature, from warm amber to cool white.
  const k=Math.max(2000,Math.min(6500,Number(temperature)||3000)),warm=new T.Color().setRGB(1,Math.min(1,.55+(k-2000)/4500*.45),Math.min(1,.27+(k-2000)/4500*.73));
  const camera=new T.PerspectiveCamera(42,policy.width/policy.height,.04,Math.max(100,extent*40));
  async function render(view,{signal,onProgress,shouldFinish}={}){
   if(disposed||gl.isContextLost())throw Error('The render context was lost. Try a lower resolution.');
   camera.position.copy(xyz(view.position));camera.fov=view.fov;camera.updateProjectionMatrix();camera.lookAt(xyz(view.target));
   const room=rooms.find(r=>view.kind==='room'&&r.id===view.roomId)||rooms.find(r=>['current','saved'].includes(view.kind)&&view.position[1]<Math.min(...r.walls.map(s=>level.walls.find(w=>w.id===s.wallId)?.height||2700))&&containsPoint(r.points,{x:view.position[0],y:view.position[2]}));
   const direction=camera.position.clone().sub(xyz(view.target));const hidden=hiddenWalls(cutaway,direction,{enabled:!room&&view.cutaway});
   arch.traverse(o=>{if(o.isMesh)o.visible=!hidden.has(o.userData.wallId);});ceilings.forEach(m=>m.visible=!!room);
   for(const l of practicals.children)l.shadow?.map?.dispose();practicals.clear();
   const wallIds=room?new Set(room.walls.map(w=>w.wallId)):null;
   for(const o of level.openings.filter(o=>o.kind==='window'&&(!wallIds||wallIds.has(o.wallId))).slice(0,room?8:12)){
    const w=level.walls.find(w=>w.id===o.wallId);if(!w)continue;const p=at(w,o.offset),d=Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y)||1;
    const side=room?.walls.find(s=>s.wallId===w.id)?.side,sign=side==='right'?-1:1,offset=(w.thickness||150)/2+180;
    point(light.sky,light.window,p.x-(w.b.y-w.a.y)/d*offset*sign,o.sill+o.height*.65,p.y+(w.b.x-w.a.x)/d*offset*sign,5,Math.min(1.2,o.width/1000*.7));
   }
   if(light.lamp)for(const o of (level.furniture||[]).filter(o=>['pendant','floor-lamp','table-lamp'].includes(o.product)&&(!room||containsPoint(room.points,o))).slice(0,room?8:16))point(warm,light.lamp,o.x,o.elevation+o.height*(o.product==='pendant'?.025:.67),o.y,6,.16);
   if(signal?.aborted)throw new DOMException('Rendering cancelled','AbortError');
   if(policy.mode==='photo'){
    contact.visible=false;
    try{const {traceImage}=await import('./path-tracer.mjs');return await traceImage(T,renderer,scene,camera,policy,{light,sun,practicals,signal,onProgress,shouldFinish,denoise});}
    catch(e){if(signal?.aborted||e.name==='AbortError')throw e;if(gl.isContextLost())throw e;policy={...policy,mode:'enhanced',reason:e.message};onProgress?.({phase:'Enhanced fallback · '+e.message,sample:0,total:1,fallback:true});}
   }
   contact.visible=true;
   if(policy.mode==='enhanced'&&room&&practicals.children.length){const l=practicals.children.at(-1);l.castShadow=true;l.shadow.mapSize.set(512,512);l.shadow.bias=-.001;l.shadow.normalBias=.018;}
   renderer.render(scene,camera);onProgress?.({phase:'Raster rendering',sample:1,total:1,canvas:renderer.domElement});
   const blob=await new Promise((resolve,reject)=>renderer.domElement.toBlob(b=>b&&b.size?resolve(b):reject(Error('Image encoding failed. Try a lower resolution.')),'image/png'));
   if(gl.isContextLost())throw Error('The device ran out of graphics memory. Try a lower resolution.');
   return blob;
  }
  return {render,dispose,get policy(){return policy;}};
 }catch(e){dispose();throw e;}
}
