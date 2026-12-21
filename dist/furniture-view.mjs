import {getProduct,furnitureParts,ROLE_COLORS} from './furniture.mjs';
import {createFurnitureGeometries} from './furniture-geometry.mjs';
import {detailParts,pbrFinish} from './render-details.mjs';
import {materialTexture} from './textures.mjs';
const finishes={wood:'oak',fabric:'carpet',leather:'paint',metal:'satin',glass:'satin',stone:'marble',ceramic:'satin',plastic:'paint',paint:'paint'};
/** Independent scene layer: geometry is reused across items and transforms update in place. */
export function furnitureLayer(THREE,scene,{detail=false,exportMode=false,refinements=detail,compatible=false}={}){
 const root=new THREE.Group(),items=new Map(),geos=createFurnitureGeometries(THREE,{detail});
 scene.add(root);
 const outlineBox=new THREE.BoxGeometry(1.025,1.025,1.025),outlineGeo=new THREE.EdgesGeometry(outlineBox);outlineBox.dispose();
 const outlineMat=new THREE.LineBasicMaterial({color:0x648574,depthTest:false,transparent:true,opacity:.9});
 let selectedId=null;
 function disposeItem(entry){root.remove(entry.group);for(const mat of entry.materials){mat.map?.dispose();mat.dispose();}}
 function make(o){
  const group=new THREE.Group(),materials=[],byRole=new Map(),meshes=[];
  function mat(role){
   if(byRole.has(role))return byRole.get(role);
   const main=role==='body',finish=main?o.material:role==='glass'?'glass':role==='metal'?'metal':exportMode&&role==='stone'?'stone':exportMode&&['linen','seam'].includes(role)?'fabric':'paint',color=main?o.color:role==='seam'?o.color:role==='linen'?'#ddd7cd':role==='bulb'?'#fff0cf':role==='soil'?'#675243':role==='leaf'?'#678744':ROLE_COLORS[role]||o.color;
   const pbr=pbrFinish(finish);
   const map=!compatible&&(main||exportMode)&&['wood','fabric','stone'].includes(finish)?materialTexture(THREE,{material:finishes[finish],color},false,{detail}):null;
   const material=new THREE.MeshStandardMaterial({color:map?'#ffffff':color,map,bumpMap:exportMode?map:null,bumpScale:exportMode?pbr.bump:.001,roughness:exportMode?pbr.roughness:finish==='metal'?.32:finish==='glass'?.24:finish==='leather'?.54:.86,metalness:exportMode?pbr.metalness:finish==='metal'?.55:0,transparent:finish==='glass',opacity:finish==='glass'?.45:1,depthWrite:finish!=='glass'});
   material.userData.previewColor=color;materials.push(material);byRole.set(role,material);return material;
  }
  const shape=getProduct(o.product).shape;
  for(const p of [...furnitureParts(shape),...(exportMode&&refinements?detailParts(shape):[])]){const m=new THREE.Mesh(geos[p.type],mat(p.role));m.position.set(p.x,p.y,p.z);m.scale.set(p.w,p.h,p.d);m.userData={kind:'furniture',id:o.id};if(exportMode){m.castShadow=!m.material.transparent;m.receiveShadow=true;}group.add(m);meshes.push(m);}
  const outline=new THREE.LineSegments(outlineGeo,outlineMat);outline.position.y=.5;outline.visible=selectedId===o.id;outline.renderOrder=100;group.add(outline);
  root.add(group);return {group,outline,materials,meshes,key:[o.product,o.material,o.color].join('|')};
 }
 function position(entry,o,origin){entry.group.position.set((o.x-origin.x)/1000,(o.elevation+3)/1000,(o.y-origin.z)/1000);entry.group.rotation.y=-o.rotation*Math.PI/180;entry.group.scale.set(o.width/1000,o.height/1000,o.depth/1000);}
 function sync(list,origin){const ids=new Set(list.map(o=>o.id));for(const [id,e] of items)if(!ids.has(id)){disposeItem(e);items.delete(id);}
  for(const o of list){let e=items.get(o.id),key=[o.product,o.material,o.color].join('|');if(e?.key!==key){if(e)disposeItem(e);e=make(o);items.set(o.id,e);}position(e,o,origin);}
 }
 return {sync,setOutlineColor:color=>outlineMat.color.set(color),pickables:()=>[...items.values()].flatMap(e=>e.meshes),preview:(o,origin)=>{const entry=items.get(o.id);if(entry)position(entry,o,origin);},
 highlight:id=>{selectedId=id;for(const [k,e] of items){e.outline.visible=k===id;for(const m of e.materials)m.emissive.setHex(k===id?0x124b41:0x000000);}},
 dispose:()=>{for(const e of items.values())disposeItem(e);items.clear();Object.values(geos).forEach(g=>g.dispose());outlineGeo.dispose();outlineMat.dispose();scene.remove(root);}};
}
/** Local, build-generated product previews; no external image URLs or GPU needed. */
export function furnitureThumbnail(product){return './catalog/'+product.id+'.png';}
