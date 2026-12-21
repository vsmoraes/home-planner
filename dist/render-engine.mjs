import {furnitureLayer} from './furniture-view.mjs';
import {materialTexture} from './textures.mjs';
import {cutawayWalls,hiddenWalls} from './cutaway.mjs';
import {detectRooms,containsPoint} from './interior.mjs';
import {at} from './model.mjs';
import {LIGHT_SCENARIOS,RENDER_QUALITIES} from './render-plan.mjs';

/** A short-lived export renderer. Never edits the live scene, project or camera. */
export function createRenderSession(T,{architecture,origin,level,quality='high',lighting='day'}){
 const q=RENDER_QUALITIES[quality],light=LIGHT_SCENARIOS[lighting];
 if(!q||!light)throw Error('Invalid render settings.');
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 const owned=new Set(),scene=new T.Scene();let furniture,environment,disposed=false;
 function dispose(){if(disposed)return;disposed=true;furniture?.dispose();for(const r of owned)r.dispose();environment?.dispose();renderer.dispose();renderer.forceContextLoss();}
 try{
  const gl=renderer.getContext(),max=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
  if(q.width>max||q.height>max||q.width>renderer.capabilities.maxTextureSize)throw Error('This device cannot render that resolution. Try Draft or High.');
  renderer.setPixelRatio(1);renderer.setSize(q.width,q.height,false);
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
   if(f&&m.map){const map=materialTexture(T,f,f.wall,{detail:q.detail});map.repeat.set(f.repeatX,f.repeatY);owned.add(map);c.map=map;c.bumpMap=map;c.bumpScale=f.material==='carpet'?.0025:.0012;}
   return c;
  }
  arch.traverse(o=>{if(o.isGridHelper||o.userData.proxy){remove.push(o);return;}if(o.isMesh){o.visible=true;o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);o.castShadow=o.userData.kind!=='floor'&&(Array.isArray(o.material)||!o.material.transparent);o.receiveShadow=true;}});
  remove.forEach(o=>o.removeFromParent());scene.add(arch);
  furniture=furnitureLayer(T,scene,{detail:q.detail,exportMode:true});furniture.sync(level.furniture||[],origin);
  const rooms=detectRooms(level),cutaway=cutawayWalls(level.walls,rooms,origin),ceilings=[];
  const xyz=p=>new T.Vector3((p[0]-origin.x)/1000,p[1]/1000,(p[2]-origin.z)/1000);
  const ceilingMat=new T.MeshStandardMaterial({color:0xf6f2e7,roughness:.9,side:T.DoubleSide});owned.add(ceilingMat);
  for(const r of rooms){
   const h=Math.min(...r.walls.map(s=>level.walls.find(w=>w.id===s.wallId)?.height||2700));
   const shape=new T.Shape(r.points.map(p=>new T.Vector2((p.x-origin.x)/1000,-(p.y-origin.z)/1000)));
   const geo=new T.ShapeGeometry(shape);owned.add(geo);const m=new T.Mesh(geo,ceilingMat);m.rotation.x=-Math.PI/2;m.position.y=h/1000;m.receiveShadow=true;scene.add(m);ceilings.push(m);
  }
  scene.add(new T.HemisphereLight(light.sky,light.ground,light.ambient));
  const box=new T.Box3().setFromObject(arch),size=box.getSize(new T.Vector3()),extent=Math.max(4,size.length()||10);
  const sun=new T.DirectionalLight(light.sunColor,light.sun);sun.position.set(extent*.65,extent*.85,-extent*.45);sun.castShadow=true;
  const s=sun.shadow;s.mapSize.set(q.shadowSize,q.shadowSize);s.camera.left=s.camera.bottom=-extent*.65;s.camera.right=s.camera.top=extent*.65;s.camera.near=.1;s.camera.far=extent*3;s.bias=-.0002;s.normalBias=.018;scene.add(sun);
  const fill=new T.DirectionalLight(light.sky,light.fill);fill.position.set(-5,5,7);scene.add(fill);
  const practicals=new T.Group();scene.add(practicals);
  function point(color,intensity,x,y,z,distance){const l=new T.PointLight(color,intensity,distance,2);l.position.copy(xyz([x,y,z]));practicals.add(l);}
  const camera=new T.PerspectiveCamera(42,q.width/q.height,.04,Math.max(100,extent*40));
  async function render(view){
   if(disposed||gl.isContextLost())throw Error('The render context was lost. Try a lower resolution.');
   camera.position.copy(xyz(view.position));camera.fov=view.fov;camera.updateProjectionMatrix();camera.lookAt(xyz(view.target));
   const room=rooms.find(r=>view.kind==='room'&&r.id===view.roomId)||rooms.find(r=>view.kind==='current'&&view.position[1]<Math.min(...r.walls.map(s=>level.walls.find(w=>w.id===s.wallId)?.height||2700))&&containsPoint(r.points,{x:view.position[0],y:view.position[2]}));
   const direction=camera.position.clone().sub(xyz(view.target));const hidden=hiddenWalls(cutaway,direction,{enabled:!room&&view.cutaway});
   arch.traverse(o=>{if(o.isMesh)o.visible=!hidden.has(o.userData.wallId);});ceilings.forEach(m=>m.visible=!!room);
   practicals.clear();
   const wallIds=room?new Set(room.walls.map(w=>w.wallId)):null;
   for(const o of level.openings.filter(o=>o.kind==='window'&&(!wallIds||wallIds.has(o.wallId))).slice(0,room?8:12)){
    const w=level.walls.find(w=>w.id===o.wallId);if(!w)continue;const p=at(w,o.offset),d=Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y)||1;
    const side=room?.walls.find(s=>s.wallId===w.id)?.side,sign=side==='right'?-1:1,offset=(w.thickness||150)/2+180;
    point(light.sky,light.window,p.x-(w.b.y-w.a.y)/d*offset*sign,o.sill+o.height*.65,p.y+(w.b.x-w.a.x)/d*offset*sign,5);
   }
   if(light.lamp)for(const o of (level.furniture||[]).filter(o=>['pendant','floor-lamp','table-lamp'].includes(o.product)&&(!room||containsPoint(room.points,o))).slice(0,room?8:16))point(0xffd5a5,light.lamp,o.x,o.elevation+o.height*(o.product==='pendant'?.16:.83),o.y,6);
   // Interior ambient compensates for the ceiling; the window lights add local gradients.
   renderer.render(scene,camera);
   const blob=await new Promise((resolve,reject)=>renderer.domElement.toBlob(b=>b&&b.size?resolve(b):reject(Error('Image encoding failed. Try a lower resolution.')),'image/png'));
   if(gl.isContextLost())throw Error('The device ran out of graphics memory. Try a lower resolution.');
   return blob;
  }
  return {render,dispose};
 }catch(e){dispose();throw e;}
}
