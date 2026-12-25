import {assetPreview} from './realistic-assets.mjs';
import {getProduct} from './furniture.mjs';
import {visualParts,furnitureFinish} from './furniture-visuals.mjs';
import {createFurnitureGeometries,mergePartGeometries} from './furniture-geometry.mjs';
import {materialTexture} from './textures.mjs';

/** Independent scene layer. Every product has one cached geometry per
 * material role, not one draw call and GPU allocation per decorative part. */
export function furnitureLayer(THREE,scene,{assets=null,details=null,quality=null,onChange=()=>{}}={}){
 const root=new THREE.Group(),items=new Map(),geos=createFurnitureGeometries(THREE),productGeos=new Map(),textures=new Map();
 scene.add(root);
 const outlineBox=new THREE.BoxGeometry(1.025,1.025,1.025),outlineGeo=new THREE.EdgesGeometry(outlineBox);outlineBox.dispose();
 const outlineMat=new THREE.LineBasicMaterial({color:0x648574,depthTest:false,transparent:true,opacity:.9});
 let selectedIds=new Set(),visibleIds=null;
 function acquireMap(texture){
  if(!texture||typeof document==='undefined')return null;
  let entry=textures.get(texture);
  if(!entry){entry={map:materialTexture(THREE,{material:texture,color:'#f2f2f2'}),refs:0};textures.set(texture,entry);}
  entry.refs++;return entry.map;
 }
 function releaseMap(texture){
  if(!texture)return;const entry=textures.get(texture);if(!entry)return;
  if(--entry.refs===0){entry.map?.dispose();textures.delete(texture);}
 }
 function geometryFor(product){
  if(!productGeos.has(product.id))productGeos.set(product.id,mergePartGeometries(THREE,geos,visualParts(product)));
  return productGeos.get(product.id);
 }
 function disposeMaterials(entry){for(const mat of entry.materials){if(!mat.userData.imported)releaseMap(mat.userData.texture);mat.dispose();}}
 function disposeItem(entry){root.remove(entry.group);disposeMaterials(entry);}
 function make(o){
  const group=new THREE.Group(),materials=[],meshes=[],product=getProduct(o.product);
  for(const [role,geometry] of geometryFor(product)){
   const finish=furnitureFinish(o,role),map=acquireMap(finish.texture);
   const physical=quality?.physical&&['fabric','ceramic','leather','stone','wood'].includes(finish.finish);const Material=physical?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial;
   const material=new Material({color:finish.color,map,roughness:finish.roughness,metalness:finish.metalness,transparent:finish.transparent,opacity:finish.transparent?.38:1,depthWrite:!finish.transparent});
   if(physical){if(finish.finish==='fabric'){material.sheen=.7;material.sheenColor.set(finish.color);material.sheenRoughness=.7;}else {material.clearcoat=finish.finish==='ceramic'?.30:finish.finish==='stone'?.24:.12;material.clearcoatRoughness=finish.finish==='stone'?.24:.40;}}
   if(finish.texture)details?.apply(material,finish.texture,finish.color);
   material.userData.texture=map?finish.texture:null;
   // Luminous lamp diffusers without adding dozens of scene lights or GPU passes.
   material.userData.baseEmissive=role==='bulb'?0xbe8a43:0;material.emissive.setHex(selectedIds.has(o.id)?0x124b41:material.userData.baseEmissive);material.emissiveIntensity=role==='bulb'?.55:1;materials.push(material);
   const m=new THREE.Mesh(geometry,material);m.castShadow=!finish.transparent;m.receiveShadow=true;m.userData={kind:'furniture',id:o.id};group.add(m);meshes.push(m);
  }
  const outline=new THREE.LineSegments(outlineGeo,outlineMat);outline.position.y=.5;outline.visible=selectedIds.has(o.id);outline.renderOrder=100;group.add(outline);
  group.visible=!visibleIds||visibleIds.has(o.id);root.add(group);const entry={group,outline,materials,meshes,key:[o.product,o.material,o.color].join('|')};
  const swap=()=>{if(items.get(o.id)!==entry)return;const imported=assets?.instance(product,o);if(!imported)return;for(const m of entry.meshes)m.removeFromParent();disposeMaterials(entry);entry.group.add(imported.root);entry.imported=true;entry.materials=imported.materials;entry.meshes=imported.meshes;entry.outline.visible=selectedIds.has(o.id);for(const m of entry.materials)if(selectedIds.has(o.id))m.emissive?.setHex(0x124b41);onChange();};
  assets?.request(product).then(model=>{if(model)swap();});return entry;
 }
 function position(entry,o,origin){entry.group.position.set((o.x-origin.x)/1000,(o.elevation+3)/1000,(o.y-origin.z)/1000);entry.group.rotation.y=-o.rotation*Math.PI/180;entry.group.scale.set(o.width/1000,o.height/1000,o.depth/1000);}
 function sync(list,origin){const ids=new Set(list.map(o=>o.id));for(const [id,e] of items)if(!ids.has(id)){disposeItem(e);items.delete(id);}
  for(const o of list){let e=items.get(o.id),key=[o.product,o.material,o.color].join('|');if(e?.key!==key){if(e)disposeItem(e);e=make(o);items.set(o.id,e);}position(e,o,origin);}
  // Product geometry is bounded by the current project, including after delete.
  const active=new Set(list.map(o=>o.product));for(const [id,byRole] of productGeos)if(!active.has(id)){for(const g of byRole.values())g.dispose();productGeos.delete(id);}
 }
 return {sync,assetCount:()=>[...items.values()].filter(e=>e.imported).length,setOutlineColor:color=>outlineMat.color.set(color),pickables:()=>[...items.values()].filter(e=>e.group.visible).flatMap(e=>e.meshes),preview:(o,origin)=>{const entry=items.get(o.id);if(entry)position(entry,o,origin);},
 setVisibleIds:ids=>{visibleIds=ids?new Set(ids):null;for(const [id,e] of items)e.group.visible=!visibleIds||visibleIds.has(id);},
 highlight:ids=>{const next=new Set(Array.isArray(ids)?ids:ids?[ids]:[]);for(const [id,e] of items){const selected=next.has(id);if(e.outline.visible!==selected){e.outline.visible=selected;for(const m of e.materials)m.emissive?.setHex(selected?0x124b41:m.userData.baseEmissive||0);}}selectedIds=next;},
 dispose:()=>{for(const e of items.values())disposeItem(e);items.clear();for(const byRole of productGeos.values())for(const g of byRole.values())g.dispose();productGeos.clear();Object.values(geos).forEach(g=>g.dispose());outlineGeo.dispose();outlineMat.dispose();scene.remove(root);}};
}
/** Offline, build-generated previews of the same model. */
export function furnitureThumbnail(product){return assetPreview(product.id)||'./catalog/'+product.id+'.png';}
