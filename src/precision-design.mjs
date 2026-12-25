import {footprint,insideRoom,getProduct,collisions} from './furniture.mjs';
import {wallPolygon} from './wall-junctions.mjs';
import {moveRect,MAGNET_DISTANCE} from './precision.mjs';
const eps=1e-5,sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),cross=(a,b)=>a.x*b.y-a.y*b.x,dot=(a,b)=>a.x*b.x+a.y*b.y;
export const selectedFurniture=(l,ids)=>l.furniture.filter(o=>ids.includes(o.id));
export function groupIds(l,id){const o=l.furniture.find(f=>f.id===id);return o?.groupId?l.furniture.filter(f=>f.groupId===o.groupId).map(f=>f.id):o?[id]:[];}
export function toggleIds(l,ids,id){const group=groupIds(l,id);return group.every(i=>ids.includes(i))?ids.filter(i=>!group.includes(i)):[...new Set([...ids,...group])];}
export function planarBounds(items){const p=items.flatMap(footprint);if(!p.length)return null;return {left:Math.min(...p.map(v=>v.x)),right:Math.max(...p.map(v=>v.x)),top:Math.min(...p.map(v=>v.y)),bottom:Math.max(...p.map(v=>v.y))};}
export function translationPatches(items,dx,dy){return items.some(o=>o.locked)||![dx,dy].every(Number.isFinite)?[]:items.map(o=>({id:o.id,x:o.x+dx,y:o.y+dy}));}
export function rotationPatches(items,degrees){if(!items.length||items.some(o=>o.locked)||!Number.isFinite(degrees))return [];const b=planarBounds(items),x=(b.left+b.right)/2,y=(b.top+b.bottom)/2,r=degrees*Math.PI/180;return items.map(o=>({id:o.id,x:x+(o.x-x)*Math.cos(r)-(o.y-y)*Math.sin(r),y:y+(o.x-x)*Math.sin(r)+(o.y-y)*Math.cos(r),rotation:((o.rotation+degrees)%360+360)%360}));}
export function alignmentPatches(items,edge){
 if(items.length<2||items.some(o=>o.locked))return [];
 const b=planarBounds(items),horizontal=['left','center-x','right'].includes(edge),center=edge.startsWith('center'),key=horizontal?'x':'y';
 const value=center?(horizontal?(b.left+b.right)/2:(b.top+b.bottom)/2):b[edge];if(!Number.isFinite(value))return [];
 return items.map(o=>{const p=planarBounds([o]),v=center?(horizontal?(p.left+p.right)/2:(p.top+p.bottom)/2):p[edge];return {id:o.id,[key]:o[key]+value-v};});
}
export function roomContains(room,o){return !!room&&!!o&&(insideRoom(o,room.points)||footprint(o).some(p=>insideRoom(p,room.points)));}
const verticalOverlap=(a,b)=>Math.min((a.elevation||0)+a.height,(b.elevation||0)+b.height)-Math.max(a.elevation||0,b.elevation||0)>1;
function raySegment(p,n,a,b){const v=sub(b,a),d=cross(n,v);if(Math.abs(d)<eps)return null;const t=cross(sub(a,p),v)/d,u=cross(sub(a,p),n)/d;return t>=-eps&&u>=-eps&&u<=1+eps?Math.max(0,t):null;}
/** Nearest measured horizontal gap in each local direction, from actual rotated
 * footprint edge to wall face / overlapping-height object. Three samples per edge. */
export function clearanceGuides(level,o,{exclude=[],max=4000}={}){
 const skip=new Set([o.id,...exclude]),poly=footprint(o),targets=[
  ...level.walls.filter(w=>verticalOverlap(o,w)).map(w=>({id:w.id,kind:'wall',poly:wallPolygon(w)})),
  ...[...level.columns,...level.furniture].filter(v=>!skip.has(v.id)&&v.product!=='rug'&&verticalOverlap(o,v)).map(v=>({id:v.id,kind:v.kind,poly:footprint(v)}))
 ];
 return poly.flatMap((a,i)=>{const b=poly[(i+1)%4],v=sub(b,a),len=Math.hypot(v.x,v.y),n={x:v.y/len,y:-v.x/len};let best=null;
  for(const t of [.1,.5,.9]){const p={x:a.x+v.x*t,y:a.y+v.y*t};for(const target of targets){for(let j=0;j<target.poly.length;j++){const d=raySegment(p,n,target.poly[j],target.poly[(j+1)%target.poly.length]);if(d!==null&&d<=max&&(!best||d<best.distance-eps)){best={a:p,b:{x:p.x+n.x*d,y:p.y+n.y*d},distance:d,kind:target.kind,id:target.id};}}}}
  return best&&best.distance>1?[best]:[];
 });
}
const centerValues=(b,axis)=>axis==='x'?[b.left,(b.left+b.right)/2,b.right]:[b.top,(b.top+b.bottom)/2,b.bottom];
/** Keep physical wall/edge magnets first; add near-parallel center/edge alignment
 * in the free axis, including objects separated by a gap. */
export function precisionMove(level,o,x,y,{step=10,magnet=true,exclude=[],tolerance=MAGNET_DISTANCE}={}){
 const ignored=new Set([o.id,...exclude]),l={...level,furniture:level.furniture.filter(f=>!ignored.has(f.id))};
 const base=moveRect(l,o,x,y,{step,magnet,tolerance});if(!magnet)return {patch:base,guides:[]};
 const free=moveRect(l,o,x,y,{step,magnet:false}),patch={...base},guides=[];
 for(const axis of ['x','y']){
  if(Math.abs(base[axis]-free[axis])>.001)continue; // respect contact magnet
  const p={...o,...patch},bound=planarBounds([p]);let best=null;
  for(const f of l.furniture){if(!verticalOverlap(o,f)||Math.hypot(f.x-p.x,f.y-p.y)>3500)continue;const other=planarBounds([f]),av=centerValues(bound,axis),bv=centerValues(other,axis);
   for(let i=0;i<3;i++){const gap=bv[i]-av[i];if(Math.abs(gap)<=tolerance&&(!best||Math.abs(gap)<Math.abs(best.gap)))best={gap,value:bv[i],other:f};}}
  if(best){const trial={...p,[axis]:p[axis]+best.gap};if(collisions(l,trial).length<=collisions(l,p).length){patch[axis]+=best.gap;const other=best.other;guides.push(axis==='x'?{a:{x:best.value,y:p.y},b:{x:best.value,y:other.y}}:{a:{x:p.x,y:best.value},b:{x:other.x,y:best.value}});}}
 }
 return {patch,guides};
}
const supports=new Set(['cabinet','island','sink','vanity-double','slab','desk','table','roundtable','drawers','utility-sink']);
/** Put an accessory on a physically fitting nearby host, without changing its size.
 * The nearest compatible surface is chosen only when its footprint fits. */
export function surfaceMount(level,o,position,{magnet=true,tolerance=75}={}){
 const p=getProduct(o.product);if(!magnet||!['countertop','inset'].includes(p?.mount))return position;
 const proposed={...o,...position};let best=null;
 for(const h of level.furniture){const hp=getProduct(h.product);if(h.id===o.id||!supports.has(hp?.shape)||(['Kitchen','Bathroom','Laundry'].includes(p.category)&&hp.category!==p.category))continue;
  const r=h.rotation*Math.PI/180,u={x:Math.cos(r),y:Math.sin(r)},v={x:-u.y,y:u.x},d=sub(proposed,h);
  const localX=dot(d,u),localY=dot(d,v),angle=(proposed.rotation-h.rotation)*Math.PI/180,rx=(Math.abs(Math.cos(angle))*o.width+Math.abs(Math.sin(angle))*o.depth)/2,ry=(Math.abs(Math.sin(angle))*o.width+Math.abs(Math.cos(angle))*o.depth)/2;
  const maxX=h.width/2-rx,maxY=h.depth/2-ry;if(maxX<0||maxY<0||Math.abs(localX)>maxX+tolerance||Math.abs(localY)>maxY+tolerance)continue;
  const sx=Math.max(-maxX,Math.min(maxX,localX)),sy=Math.max(-maxY,Math.min(maxY,localY)),patch={x:h.x+u.x*sx+v.x*sy,y:h.y+u.y*sx+v.y*sy,elevation:Math.max(0,h.elevation+h.height-(p.mount==='inset'?o.height:0))};
  const dist=Math.hypot(localX,localY);if(!best||dist<best.dist)best={patch,dist};
 }
 return best?.patch??position;
}
