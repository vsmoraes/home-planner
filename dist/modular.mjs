import {CATALOG,getProduct,createFurniture,collisions} from './furniture.mjs';
const types={
 'cabinet-base':'base','cabinet-base-400':'base','cabinet-base-800':'base','sink':'base','dishwasher':'base','range':'base',
 'cabinet-wall':'upper','cabinet-wall-400':'upper','cabinet-wall-800':'upper',
 'wardrobe':'wardrobe','wardrobe-narrow':'wardrobe','wardrobe-wide':'wardrobe',
 'counter':'counter','bookcase':'shelving','cube-shelf':'shelving','laundry-cabinet':'laundry','utility-sink':'laundry'
};
export const moduleFamily=id=>types[id]||null;
export const moduleProducts=id=>CATALOG.filter(p=>moduleFamily(id)&&moduleFamily(p.id)===moduleFamily(id));
const axes=o=>{const r=o.rotation*Math.PI/180;return {u:{x:Math.cos(r),y:Math.sin(r)},v:{x:-Math.sin(r),y:Math.cos(r)}};};
const angleDiff=(a,b)=>Math.abs(((a-b+540)%360)-180);
/** Match the exact side face and align backs, even for dissimilar module depths. */
export function adjacentModule(host,o,side){
 const {u,v}=axes(host),x=(host.width+o.width)/2*(side==='left'?-1:1),y=(o.depth-host.depth)/2;
 return {...o,x:host.x+u.x*x+v.x*y,y:host.y+u.y*x+v.y*y,rotation:host.rotation,elevation:host.elevation};
}
export function modularSnap(level,o,position,{magnet=true,tolerance=115,exclude=[]}={}){
 if(!magnet||!moduleFamily(o.product))return null;
 const skip=new Set([o.id,...exclude]);let best=null;
 for(const host of level.furniture){
  if(skip.has(host.id)||moduleFamily(host.product)!==moduleFamily(o.product)||Math.abs(host.elevation-o.elevation)>100||angleDiff(host.rotation,o.rotation)>25)continue;
  for(const side of ['left','right']){
   const next=adjacentModule(host,o,side),distance=Math.hypot(next.x-position.x,next.y-position.y);
   if(distance>tolerance||collisions(level,next).length)continue;
   if(!best||distance<best.distance)best={patch:{x:next.x,y:next.y,rotation:next.rotation,elevation:next.elevation},host:host.id,distance};
  }
 }
 return best;
}
export function extendModule(level,host,productId,side,id){
 const p=getProduct(productId);if(!p||host.locked||moduleFamily(host.product)!==moduleFamily(productId)||!moduleFamily(productId))return null;
 const o=adjacentModule(host,createFurniture(p,0,0,id),side);
 if(host.material===p.material){o.material=host.material;o.color=host.color;}
 return collisions(level,o).length?null:o;
}
/** A single continuous worktop above a straight run of compatible base units.
 * Reject gaps, different heights, or a run that would obstruct other objects. */
export function countertopForRun(level,items,id){
 if(items.length<2||items.some(o=>o.locked||moduleFamily(o.product)!=='base'))return null;
 const host=items[0],{u,v}=axes(host),top=host.elevation+host.height;
 const projected=items.map(o=>{const x=(o.x-host.x)*u.x+(o.y-host.y)*u.y,y=(o.x-host.x)*v.x+(o.y-host.y)*v.y;return {o,left:x-o.width/2,right:x+o.width/2,back:y-o.depth/2,front:y+o.depth/2};}).sort((a,b)=>a.left-b.left);
 if(projected.some((p,i)=>angleDiff(p.o.rotation,host.rotation)>.1||Math.abs(p.o.elevation+p.o.height-top)>1||Math.abs(p.back-projected[0].back)>1||i>0&&Math.abs(projected[i-1].right-p.left)>1))return null;
 const left=projected[0].left,right=projected.at(-1).right,back=projected[0].back,front=Math.max(...projected.map(f=>f.front)),x=(left+right)/2,y=(back+front)/2;
 const o={...createFurniture(getProduct('counter'),host.x+u.x*x+v.x*y,host.y+u.y*x+v.y*y,id),width:right-left,depth:front-back,rotation:host.rotation,elevation:top};
 return o.width>50000||collisions(level,o).length?null:o;
}
