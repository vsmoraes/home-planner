import {sceneGeometry} from './geometry3d.mjs';
import {bounds} from './model.mjs';
import {exposedBoxFaces} from './surfaces.mjs';
import {detectRooms,wallFinish,floorFinish,columnFinish} from './interior.mjs';
import {cutawayWalls,hiddenWalls} from './cutaway.mjs';
import {skirtingFaces} from './render-detail.mjs';
import {materialTexture} from './textures.mjs';
import {createAssetLibrary,createDetailLibrary} from './realistic-assets.mjs';
import {furnitureLayer} from './furniture-view.mjs';
import {createContactShadows} from './contact-shadows.mjs';
import {REALISTIC_ASSETS} from './asset-manifest.mjs';
import {getProduct} from './furniture.mjs';
/** Independent photographic scene. Uses canonical exposed faces and exactly the same asset envelopes as the editor. */
export function createPhotoScene(T,renderer,level,quality,onReady){
 const scene=new T.Scene();scene.background=new T.Color(0xe4ded3);
 const data=sceneGeometry(level),{geometry,origin}=data,b=bounds(level),rooms=detectRooms(level),extent=Math.max(2,Math.hypot(b.width,b.height,data.height)/1000);
 const group=new T.Group();scene.add(group);const mats=new Set(),geos=new Set();let closed=false,env=null;
 const assets=createAssetLibrary(T,{quality}),details=createDetailLibrary(T,{quality,onReady:()=>!closed&&onReady()});
 const furniture=furnitureLayer(T,scene,{assets,details,quality,onChange:()=>!closed&&onReady()});
 const contact=createContactShadows(T,scene);
 const material=opts=>{const m=new T.MeshStandardMaterial(opts);mats.add(m);return m;};
 const plain={wall:material({color:0xe9e6db,roughness:.88}),column:material({color:0x7d9196}),door:material({color:0xa7794c,roughness:.52}),frame:material({color:0x514b43,roughness:.32,metalness:.4}),glass:material({color:0xd9e8e8,transparent:true,opacity:.18,depthWrite:false,roughness:.1,metalness:.1}),base:material({color:0xd6d0c0,roughness:.95}),trim:material({color:0xf0ede5,roughness:.5})};
 function finish(f,wall=false,rx=1,ry=1){const map=['paint','satin'].includes(f.material)?null:materialTexture(T,f,wall);if(map)map.repeat.set(rx,ry);const m=material({color:map?'#ffffff':f.color,map,roughness:f.material==='satin'?.32:f.material==='marble'?.32:.85,side:wall?T.FrontSide:T.DoubleSide});
 const key=({plaster:'plaster',laminate:'oak',wood:'oak',woodgrain:'woodgrain',oak:'oak',tile:'tile',marble:'marble',concrete:'concrete',carpet:'carpet'})[f.material];if(key)details.apply(m,key,f.color,[rx,ry],true);return m;}
 function faceGeo(faces){const g=new T.BufferGeometry(),ps=[],ns=[],uv=[];for(const f of faces){const start=ps.length/3;for(let i=1;i<f.vertices.length-1;i++)for(const j of [0,i,i+1]){const v=f.vertices[j];ps.push(...v.position.map(x=>x/1000));ns.push(...f.normal);uv.push(...v.uv);}g.addGroup(start,ps.length/3-start,f.materialIndex);}g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('normal',new T.Float32BufferAttribute(ns,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return g;}
 const ceilingMaterial=material({color:0xf5f2e9,roughness:.9,side:T.DoubleSide});const ceilings=[],wallMeshes=[],hosts=new Map(level.openings.map(o=>[o.id,o.wallId])),cutaway=cutawayWalls(level.walls,rooms,origin);
 function box(o,faces){if(faces&&!faces.length)return;const g=faces?faceGeo(faces):new T.BoxGeometry(o.width/1000,o.height/1000,o.depth/1000);geos.add(g);let m=plain[o.kind]||plain.wall;
 if(o.kind==='wall'){const w=level.walls.find(w=>w.id===o.id);
 // UVs in exposedBoxFaces are normalized per box; use clones with dimension-correct repeats.
 const pair=[finish(wallFinish(w,'left'),true,o.width/1000,o.height/1000),finish(wallFinish(w,'right'),true,o.width/1000,o.height/1000)];m=[plain.wall,plain.wall,plain.wall,plain.wall,...pair];
 }else if(o.kind==='column')m=finish(columnFinish(level.columns.find(c=>c.id===o.id)),true,o.width/1000,o.height/1000);
 const mesh=new T.Mesh(g,m);mesh.position.set((o.x-origin.x)/1000,o.y/1000,(o.z-origin.z)/1000);mesh.rotation.y=o.rotation;mesh.castShadow=!['glass','base'].includes(o.kind);mesh.receiveShadow=true;group.add(mesh);
 const host=o.kind==='wall'?o.id:hosts.get(o.id);if(host)wallMeshes.push({mesh,host});
 if(o.kind==='wall'&&faces){const f=skirtingFaces(o,faces);if(f.length){const g=faceGeo(f);geos.add(g);const trim=new T.Mesh(g,plain.trim);trim.castShadow=trim.receiveShadow=true;mesh.add(trim);}}
 }
 box({kind:'base',x:b.x+b.width/2,z:b.y+b.height/2,y:-85,width:b.width+350,height:130,depth:b.height+350,rotation:0});
 for(const r of rooms){const f=floorFinish(level,r.id),shape=new T.Shape((r.centrelinePoints||r.points).map(p=>new T.Vector2((p.x-origin.x)/1000,-(p.y-origin.z)/1000))),g=new T.ShapeGeometry(shape),p=g.attributes.position,uv=g.attributes.uv,rad=f.rotation*Math.PI/180,scale=f.scale/1000;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=-p.getY(i);uv.setXY(i,(x*Math.cos(rad)+y*Math.sin(rad))/scale,(-x*Math.sin(rad)+y*Math.cos(rad))/scale);}
 geos.add(g);const m=new T.Mesh(g,finish(f));m.rotation.x=-Math.PI/2;m.position.y=.003;m.receiveShadow=true;group.add(m);const ceiling=new T.Mesh(g,ceilingMaterial);ceiling.rotation.x=Math.PI/2;ceiling.scale.y=-1;ceiling.position.y=Math.min(...r.walls.map(w=>level.walls.find(x=>x.id===w.wallId)?.height||2700))/1000-.002;ceiling.castShadow=ceiling.receiveShadow=true;ceiling.visible=false;group.add(ceiling);ceilings.push(ceiling);}
 const faces=exposedBoxFaces(geometry);geometry.forEach((o,i)=>box(o,faces[i]));
 furniture.sync(level.furniture,origin);contact.sync(level,origin,b);
 const hemi=new T.HemisphereLight(0xfff8ee,0x92816f,1.05),sun=new T.DirectionalLight(0xfff2d5,3),fill=new T.DirectionalLight(0xd7e6ff,.4);scene.add(hemi,sun,sun.target,fill);fill.position.set(-5,5,-4);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 sun.castShadow=true;sun.shadow.mapSize.set(quality.shadow,quality.shadow);sun.shadow.normalBias=.018;sun.shadow.bias=-.0002;
 const c=sun.shadow.camera,r=extent*.78;Object.assign(c,{left:-r,right:r,top:r,bottom:-r,near:.1,far:extent*4});c.updateProjectionMatrix();
 const lamps=level.furniture.filter(o=>getProduct(o.product)?.category==='Lighting'&&!['radiator'].includes(o.product));
 const lights=Array.from({length:quality.name==='desktop'?6:quality.name==='mobile'?3:1},()=>new T.PointLight(0xffcf9a,0,7,2));lights.forEach(l=>scene.add(l));
 let preset='day',baseDir=new T.Vector3(.65,1,.48);
 function lighting(value,camera){preset=value;const evening=value==='evening',night=value==='night';baseDir.set(evening?1:.65,night?.6:evening?.45:1,.48);
 sun.color.set(night?0xa9c8ff:evening?0xffbc79:0xfff2d5);sun.intensity=night?.08:evening?1.7:3.0;hemi.color.set(night?0xa6b6d2:evening?0xffe6ce:0xfff8ee);hemi.intensity=night?.12:evening?.25:env?.texture?.isTexture? .32:.7;fill.intensity=night?.04:.15;
 scene.background.set(night?0x303c4b:evening?0xe5ccae:0xe0e7e8);scene.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if('envMapIntensity' in m)m.envMapIntensity=night?.12:evening?.35:.55;});
 const near=lamps.map(o=>{const p=new T.Vector3((o.x-origin.x)/1000,(o.elevation+o.height*.65)/1000,(o.y-origin.z)/1000);return {p,d:p.distanceToSquared(camera.position)};}).sort((a,b)=>a.d-b.d);
 lights.forEach((l,i)=>{const entry=near[i];l.intensity=entry&&(night||evening)?(night?40:23):0;if(entry)l.position.copy(entry.p);});
 }
 function sample(dx=0,dy=0){sun.position.copy(baseDir).normalize().add(new T.Vector3(dx*.035,0,dy*.035)).normalize().multiplyScalar(extent*1.6);renderer.shadowMap.needsUpdate=true;}
 function visibility(camera,mode){const direction=camera.position.clone();const hidden=hiddenWalls(cutaway,direction,{enabled:mode==='overview'});for(const {mesh,host} of wallMeshes)mesh.visible=!hidden.has(host);for(const ceiling of ceilings)ceiling.visible=mode==='interior';}
 // Local HDR only. Failure leaves a functional daylight setup.
 const hdrReady=quality.name==='economy'?Promise.resolve():import('./vendor/loaders/RGBELoader.js').then(({RGBELoader})=>new RGBELoader().loadAsync(new URL('./assets/'+REALISTIC_ASSETS.environment,import.meta.url).href)).then(hdr=>{if(closed){hdr.dispose();return;}const pm=new T.PMREMGenerator(renderer);try{env=pm.fromEquirectangular(hdr);scene.environment=env.texture;onReady();}finally{hdr.dispose();pm.dispose();}}).catch(()=>{});
 const modelsReady=Promise.all(level.furniture.map(o=>assets.request(getProduct(o.product))));
 return {scene,rooms,origin,extent,data,lighting,sample,visibility,assetCount:furniture.assetCount,ready:Promise.all([hdrReady,modelsReady,details.ready()]),dispose(){if(closed)return;closed=true;furniture.dispose();assets.dispose();details.dispose();contact.dispose();env?.dispose();sun.shadow.map?.dispose();for(const m of mats){m.map?.dispose();m.dispose();}for(const g of geos)g.dispose();scene.clear();}};
}
