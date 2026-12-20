import {resizeWallGeometry,openingResize,columnResize,moveStep} from './precision.mjs';
export {moveStep};
import {wallPlacementError,openingAtJunction,wallPolygon,endCaps,junctionIntervals} from './wall-junctions.mjs';
import {validFurniture,footprint} from './furniture.mjs';
import {validWallFinish,validFloorFinish} from "./interior.mjs";
/** Canonical project model. World coordinates and dimensions are millimetres. */
export const VERSION = 1;
export const MM_PER_FT = 304.8;
export const uid = () => globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
export const clone = x => JSON.parse(JSON.stringify(x));
export const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
export const length = w => Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y);
export const angle = w => Math.atan2(w.b.y-w.a.y,w.b.x-w.a.x);
export const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
export const at = (w,t) => ({x:w.a.x+Math.cos(angle(w))*t,y:w.a.y+Math.sin(angle(w))*t});
export function projectPoint(w,p) {
  const a=angle(w), t=clamp((p.x-w.a.x)*Math.cos(a)+(p.y-w.a.y)*Math.sin(a),0,length(w)), q=at(w,t);
  return {t,point:q,distance:distance(q,p)};
}
export const unitName = u => u==='imperial' ? 'ft' : 'm';
export const toDisplay = (mm,u) => mm/(u==='imperial'?MM_PER_FT:1000);
export const fromDisplay = (n,u) => Number(n)*(u==='imperial'?MM_PER_FT:1000);
export const inputValue = (mm,u) => Number(toDisplay(mm,u).toFixed(2));
export function formatDistance(mm,u) {
  if(u==='imperial') {
    const sign=mm<0?'−':'', inches=Math.round(Math.abs(mm)/25.4*16)/16;
    const feet=Math.floor(inches/12), rest=Number((inches-feet*12).toFixed(2));
    return sign+feet+"' "+rest+'"';
  }
  return (mm/1000).toFixed(2)+' m';
}
export const formatArea=(area,u)=>u==='imperial'? (area/MM_PER_FT**2).toFixed(1)+' ft²':(area/1e6).toFixed(1)+' m²';
export const snapPoint=(p,grid)=>({x:Math.round(p.x/grid)*grid,y:Math.round(p.y/grid)*grid});
export function wall(a,b,thickness=150,height=2700) {return {id:uid(),kind:'wall',a:{...a},b:{...b},thickness,height};}
export function column(p,width=350,depth=350,height=2700) {return {id:uid(),kind:'column',x:p.x,y:p.y,width,depth,height,rotation:0};}
export function label(p,name='Room') {return {id:uid(),kind:'label',x:p.x,y:p.y,name};}
export function blank(name='Untitled home') {
  return {version:VERSION,id:uid(),name,unit:'metric',grid:250,snap:true,showGrid:true,showDimensions:true,
    defaultWallThickness:150,defaultHeight:2700,levels:[{id:uid(),name:'Ground floor',elevation:0,walls:[],openings:[],columns:[],labels:[],dimensions:[],furniture:[]}],activeLevel:0};
}
export function sample() {
  const p=blank('Example home'); const l=p.levels[0];
  const w=(ax,ay,bx,by,t=200)=>wall({x:ax,y:ay},{x:bx,y:by},t,2700);
  l.walls=[w(0,0,9800,0),w(9800,0,9800,7000),w(9800,7000,0,7000),w(0,7000,0,0),
    w(5700,0,5700,7000,150),w(5700,3450,9800,3450,150),w(0,4350,5700,4350,150),w(3150,4350,3150,7000,150)];
  const o=(i,k,t,wi,more={})=>({...createOpening(l.walls[i],k,t,wi),...more});
  l.openings=[o(0,'window',2600,2100),o(0,'window',7900,1700),o(1,'window',1700,1600),o(1,'window',5250,1600),
    o(2,'window',5400,1800),o(2,'window',1600,1300),o(3,'door',5200,950,{swing:-1}),o(4,'door',2400,900),
    o(4,'door',5200,850),o(6,'door',4500,850,{swing:-1}),o(7,'door',1200,750)];
  l.columns=[column({x:3150,y:4350},300,300),column({x:5700,y:3450},300,300)];
  l.labels=[label({x:2770,y:2250},'Living / dining'),label({x:7880,y:1725},'Bedroom'),label({x:7880,y:5250},'Bedroom 2'),label({x:1600,y:5750},'Kitchen'),label({x:4430,y:5800},'Bath')];
  return p;
}
export function createOpening(w,kind,t,width) {
  const wi=width??(kind==='door'?900:1200);
  return {id:uid(),kind,wallId:w.id,offset:clamp(t,wi/2,Math.max(wi/2,length(w)-wi/2)),width:wi,height:kind==='door'?2100:1200,sill:kind==='door'?0:900,swing:1,hinge:'start'};
}
/** Offset measured to the centre, from wall A. No overlap or out-of-wall opening. */
export function validOpening(l,o,ignoreId=o.id) {
  const w=l.walls.find(x=>x.id===o.wallId);
  if(!w||!Number.isFinite(o.width)||o.width<=0||!Number.isFinite(o.height)||o.height<=0||!Number.isFinite(o.sill)||o.sill<0||o.sill+o.height>w.height+.001||!Number.isFinite(o.offset)||o.offset-o.width/2<-.001||o.offset+o.width/2>length(w)+.001) return false;
  if(o.kind==='cutout'&&(!['rectangle','arch'].includes(o.shape??'rectangle')||(o.shape==='arch'&&o.height<o.width/2)))return false;
  return !l.openings.some(x=>x.id!==ignoreId&&x.wallId===o.wallId&&Math.abs(o.offset-x.offset)<(o.width+x.width)/2-.001);
}
export function removeElement(l,id) {
  l.walls=l.walls.filter(x=>x.id!==id);
  l.openings=l.openings.filter(x=>x.id!==id&&x.wallId!==id);
  for (const k of ['columns','labels','dimensions','furniture']) l[k]=(l[k]||[]).filter(x=>x.id!==id);
}
export function findElement(l,id) {
  return [...l.walls,...l.openings,...l.columns,...l.labels,...l.dimensions,...(l.furniture||[])].find(x=>x.id===id);
}
export function canPlaceWall(l,w) {
  if(!Number.isFinite(length(w))||length(w)<50||!Number.isFinite(w.height)||w.height<=0||!Number.isFinite(w.thickness)||w.thickness<=0||w.thickness>length(w))return false;
  const temp={...l,walls:[...l.walls.filter(x=>x.id!==w.id),w]};
  return !wallPlacementError(l,w)&&l.openings.filter(x=>x.wallId===w.id).every(o=>validOpening(temp,o));
}
export const canReplaceWall=canPlaceWall;
export function canPlaceOpening(l,o){const w=l.walls.find(x=>x.id===o.wallId);return validOpening(l,o)&&!openingAtJunction(w,o,l.walls);}
export function bounds(l,{includeFurniture=true}={}) {
  const pts=[];
  for(const w of l.walls){const [a,b]=endCaps(w,l.walls);pts.push(...wallPolygon(w,-a,length(w)+b));}
  l.columns.forEach(c=>{const r=Math.hypot(c.width,c.depth)/2;pts.push({x:c.x-r,y:c.y-r},{x:c.x+r,y:c.y+r});});
  if(includeFurniture)(l.furniture||[]).forEach(o=>pts.push(...footprint(o)));
  l.labels.forEach(c=>pts.push(c));
  l.dimensions.forEach(d=>pts.push(d.a,d.b));
  if(!pts.length)return {x:-5000,y:-3500,width:10000,height:7000};
  const x=Math.min(...pts.map(p=>p.x)),y=Math.min(...pts.map(p=>p.y));
  return {x,y,width:Math.max(1000,Math.max(...pts.map(p=>p.x))-x),height:Math.max(1000,Math.max(...pts.map(p=>p.y))-y)};
}
export function validateProject(raw) {
  const p=clone(raw), positive=n=>Number.isFinite(n)&&n>0, point=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y);
  if(!p||p.version!==VERSION||typeof p.name!=='string'||!['metric','imperial'].includes(p.unit)||!positive(p.grid)||!Array.isArray(p.levels)||p.levels.length!==1||p.activeLevel!==0) throw Error('Unsupported or invalid floor plan file.');
  if(!positive(p.defaultWallThickness)||!positive(p.defaultHeight))throw Error('Invalid project defaults.');
  const l=p.levels[0]; const ids=new Set();
  for(const key of ['walls','openings','columns','labels','dimensions']) {
    if(!Array.isArray(l[key]))throw Error('Missing '+key);
    for(const obj of l[key]) {if(typeof obj.id!=='string'||ids.has(obj.id))throw Error('Duplicate or missing element ID');ids.add(obj.id);}
  }
  for(const w of l.walls) if(w.kind!=='wall'||!point(w.a)||!point(w.b)||!positive(w.thickness)||!positive(w.height)||length(w)<50||w.thickness>length(w))throw Error('Invalid wall geometry');
  for(const o of l.openings) if(!['door','window','cutout'].includes(o.kind)||!positive(o.width)||!positive(o.height)||!Number.isFinite(o.sill)||o.sill<0||!validOpening(l,o)||(o.kind==='cutout'? !['rectangle','arch'].includes(o.shape??'rectangle')||(o.shape==='arch'&&o.height<o.width/2): !['start','end'].includes(o.hinge)||![1,-1].includes(o.swing)))throw Error('Invalid or overlapping opening');
  for(const c of l.columns) if(c.kind!=='column'||!point(c)||!positive(c.width)||!positive(c.depth)||!positive(c.height)||!Number.isFinite(c.rotation))throw Error('Invalid column');
  for(const c of l.columns) if(c.finish!==undefined&&!validWallFinish(c.finish))throw Error('Invalid column finish');
  for(const a of l.labels) if(a.kind!=='label'||!point(a)||typeof a.name!=='string')throw Error('Invalid label');
  for(const d of l.dimensions) if(d.kind!=='dimension'||!point(d.a)||!point(d.b))throw Error('Invalid dimension');
  for(const w of l.walls) if(w.finishes!==undefined&&(!w.finishes||typeof w.finishes!=='object'||Object.entries(w.finishes).some(([side,f])=>!['left','right'].includes(side)||!validWallFinish(f))))throw Error('Invalid wall finish');
  if(l.roomFinishes!==undefined&&(!l.roomFinishes||Array.isArray(l.roomFinishes)||typeof l.roomFinishes!=='object'||Object.entries(l.roomFinishes).some(([id,f])=>!id.startsWith('room:')||!validFloorFinish(f))))throw Error('Invalid floor finish');
  l.furniture=Array.isArray(l.furniture)?l.furniture:[];
  for(const o of l.furniture){if(!validFurniture(o)||ids.has(o.id))throw Error('Invalid furniture');ids.add(o.id);}
  return p;
}

/** Elevation drag is vertical-only, snaps in mm, and cannot leave the host wall. */
export function openingElevation(level,id,requested,snap=0){
  const o=level.openings.find(o=>o.id===id),w=level.walls.find(w=>w.id===o?.wallId);
  if(!w||!['window','cutout'].includes(o.kind)||!Number.isFinite(requested))return null;
  const sill=clamp(snap>0?Math.round(requested/snap)*snap:requested,0,w.height-o.height);
  const next={...o,sill};return validOpening(level,next)?next:null;
}

/** Geometry updates shared by contextual editors. Invalid changes do not mutate saved plans. */
export function resizedOpening(level,id,patch){
  const o=level.openings.find(o=>o.id===id);if(!o)return null;
  const next=openingResize(level,o,patch);return next&&canPlaceOpening(level,next)?next:null;
}
export function resizedColumn(c,patch,level){
  const next=columnResize(level,c,patch);return next&& ['width','depth','height'].every(k=>Number.isFinite(next[k])&&next[k]>0)?next:null;
}
/** Create a real cutout in the widest free horizontal segment of the selected wall. */
export function resizedWall(level,w,key,value){
 const next=resizeWallGeometry(level,w,key,value);if(!next)return null;
 const direction=angle(next),L=length(w),oldDirection=angle(w);
 const shifted=Math.abs(direction-oldDirection)<1e-6? (w.a.x-next.a.x)*Math.cos(direction)+(w.a.y-next.a.y)*Math.sin(direction):Math.abs(next.b.x-w.b.x)+Math.abs(next.b.y-w.b.y)<.001?length(next)-L:0;
 const openings=level.openings.map(o=>o.wallId===w.id?{...o,offset:o.offset+shifted}:o);
 return canReplaceWall({...level,openings},next)?{wall:next,openings}:null;
}
export function defaultCutout(level,w){
  const L=length(w),blocked=[...level.openings.filter(o=>o.wallId===w.id).map(o=>[Math.max(0,o.offset-o.width/2),Math.min(L,o.offset+o.width/2)]),...junctionIntervals(w,level.walls)].sort((a,b)=>a[0]-b[0]);
  let cursor=0,best=[0,0];for(const [a,b] of [...blocked,[L,L]]){if(a-cursor>best[1]-best[0])best=[cursor,a];cursor=Math.max(cursor,b);}
  const gap=best[1]-best[0];if(gap<50||w.height<50)return null;
  const width=Math.min(1200,gap*.8),height=Math.min(1000,w.height*.45);
  const o={id:uid(),kind:'cutout',wallId:w.id,offset:(best[0]+best[1])/2,width,height,sill:Math.min(900,w.height-height),shape:'rectangle'};
  return canPlaceOpening(level,o)?o:null;
}
