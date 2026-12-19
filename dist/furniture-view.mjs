import {getProduct,furnitureParts,ROLE_COLORS} from './furniture.mjs';
import {materialTexture} from './textures.mjs';
const finishes={wood:'oak',fabric:'carpet',leather:'paint',metal:'satin',glass:'satin',stone:'marble',ceramic:'satin',plastic:'paint',paint:'paint'};
/** Independent scene layer: geometry is reused across items and transforms update in place. */
export function furnitureLayer(THREE,scene){
 const root=new THREE.Group(),items=new Map(),geos={box:new THREE.BoxGeometry(1,1,1),cylinder:new THREE.CylinderGeometry(.5,.5,1,20),sphere:new THREE.SphereGeometry(.5,12,8)};
 scene.add(root);
 function disposeItem(entry){root.remove(entry.group);for(const mat of entry.materials){mat.map?.dispose();mat.dispose();}}
 function make(o){
  const group=new THREE.Group(),materials=[],byRole=new Map(),meshes=[];
  function mat(role){
   if(byRole.has(role))return byRole.get(role);
   const main=role==='body',finish=main?o.material:role==='glass'?'glass':role==='metal'?'metal':'paint',color=main?o.color:ROLE_COLORS[role]||o.color;
   const map=main&&['wood','fabric','stone'].includes(finish)?materialTexture(THREE,{material:finishes[finish],color}):null;
   const material=new THREE.MeshStandardMaterial({color:map?'#ffffff':color,map,roughness:finish==='metal'?.32:finish==='glass'?.24:finish==='leather'?.54:.86,metalness:finish==='metal'?.55:0,transparent:finish==='glass',opacity:finish==='glass'?.45:1,depthWrite:finish!=='glass'});
   materials.push(material);byRole.set(role,material);return material;
  }
  for(const p of furnitureParts(getProduct(o.product).shape)){const m=new THREE.Mesh(geos[p.type],mat(p.role));m.position.set(p.x,p.y,p.z);m.scale.set(p.w,p.h,p.d);m.userData={kind:'furniture',id:o.id};group.add(m);meshes.push(m);}
  root.add(group);return {group,materials,meshes,key:[o.product,o.material,o.color].join('|')};
 }
 function position(entry,o,origin){entry.group.position.set((o.x-origin.x)/1000,(o.elevation+3)/1000,(o.y-origin.z)/1000);entry.group.rotation.y=-o.rotation*Math.PI/180;entry.group.scale.set(o.width/1000,o.height/1000,o.depth/1000);}
 function sync(list,origin){const ids=new Set(list.map(o=>o.id));for(const [id,e] of items)if(!ids.has(id)){disposeItem(e);items.delete(id);}
  for(const o of list){let e=items.get(o.id),key=[o.product,o.material,o.color].join('|');if(e?.key!==key){if(e)disposeItem(e);e=make(o);items.set(o.id,e);}position(e,o,origin);}
 }
 return {sync,pickables:()=>[...items.values()].flatMap(e=>e.meshes),preview:(o,origin)=>{const entry=items.get(o.id);if(entry)position(entry,o,origin);},
 highlight:id=>{for(const [k,e] of items)for(const m of e.materials)m.emissive.setHex(k===id?0x124b41:0x000000);},
 dispose:()=>{for(const e of items.values())disposeItem(e);items.clear();Object.values(geos).forEach(g=>g.dispose());scene.remove(root);}};
}
/** Offline isometric catalog previews generated from the same model parts. */
const thumbCache=new Map();
export function furnitureThumbnail(product){
 if(thumbCache.has(product.id))return thumbCache.get(product.id);
 const c=document.createElement('canvas');c.width=240;c.height=168;const ctx=c.getContext('2d');
 ctx.fillStyle='#f1f5f4';ctx.fillRect(0,0,240,168);
 const {width:w,depth:d,height:h}=product,scale=Math.min(175/(w+d),126/(h+(w+d)*.35)),project=(x,y,z)=>[120+(x-z)*scale,135-(y+(x+z)*.35)*scale];
 const shade=(hex,k)=>'#'+hex.slice(1).match(/../g).map(s=>Math.round(parseInt(s,16)*k).toString(16).padStart(2,'0')).join('');
 const poly=(points,color)=>{ctx.beginPath();points.forEach((v,i)=>{const q=project(...v);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#00000015';ctx.stroke();};
 // Back-to-front; three visible faces for each part, using the same normalized envelope.
 const parts=furnitureParts(product.shape).sort((a,b)=>(a.x+a.z+a.y*.2)-(b.x+b.z+b.y*.2));
 for(const p of parts){const x=(p.x-p.w/2)*w,X=(p.x+p.w/2)*w,z=(p.z-p.d/2)*d,Z=(p.z+p.d/2)*d,y=(p.y-p.h/2)*h,Y=(p.y+p.h/2)*h,col=ROLE_COLORS[p.role]||product.color;
 poly([[X,y,z],[X,y,Z],[X,Y,Z],[X,Y,z]],shade(col,.82));
 poly([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],shade(col,.93));
 poly([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],col);
 }
 const url=c.toDataURL();thumbCache.set(product.id,url);return url;
}
