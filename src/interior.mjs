import {wallFootprints} from './wall-junctions.mjs';
import {innerRoomBoundary,netRoomArea} from './room-measurements.mjs';
/** Phase 3 domain helpers, independent of DOM/Three.js. All lengths are mm. */
export const FLOOR_PRESETS={
  oak:{name:'Oak hardwood',color:'#b88d5d',scale:1200}, laminate:{name:'Laminate',color:'#a99b83',scale:1200},
  tile:{name:'Ceramic tile',color:'#d2d1c9',scale:600}, marble:{name:'Marble',color:'#e4e0da',scale:900},
  concrete:{name:'Concrete',color:'#9b9da0',scale:1000}, carpet:{name:'Carpet',color:'#b8a99a',scale:500}
};
export const WALL_PRESETS={paint:'Matte paint',satin:'Satin paint',plaster:'Textured plaster',brick:'Painted brick'};
export const DEFAULT_WALL={material:'paint',color:'#e9e6db'};
export const DEFAULT_FLOOR={material:'oak',color:FLOOR_PRESETS.oak.color,scale:1200,rotation:0};
const hex=/^#[0-9a-f]{6}$/i;
export const validWallFinish=f=>!!f&&Object.hasOwn(WALL_PRESETS,f.material)&&typeof f.color==='string'&&hex.test(f.color);
export const validFloorFinish=f=>!!f&&Object.hasOwn(FLOOR_PRESETS,f.material)&&typeof f.color==='string'&&hex.test(f.color)&&Number.isFinite(f.scale)&&f.scale>=50&&f.scale<=10000&&Number.isFinite(f.rotation);
export function wallFinish(w,side){return w.finishes?.[side]??DEFAULT_WALL;}
export function floorFinish(level,id){return level.roomFinishes?.[id]??DEFAULT_FLOOR;}
export function setWallFinish(w,side,finish){if(!['left','right'].includes(side)||!validWallFinish(finish))throw Error('Invalid wall finish');w.finishes={...w.finishes,[side]:{...finish}};}
export function setFloorFinish(level,id,finish){if(!detectRooms(level).some(r=>r.id===id)||!validFloorFinish(finish))throw Error('Invalid floor finish');level.roomFinishes={...level.roomFinishes,[id]:{...finish}};}
const cross=(a,b)=>a.x*b.y-a.y*b.x,sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),dot=(a,b)=>a.x*b.x+a.y*b.y;
const point=(w,t)=>({x:w.a.x+(w.b.x-w.a.x)*t,y:w.a.y+(w.b.y-w.a.y)*t});
const clamp=t=>Math.max(0,Math.min(1,t));
const key=p=>Math.round(p.x*1000)+','+Math.round(p.y*1000);
const area=ps=>ps.reduce((s,p,i)=>s+cross(p,ps[(i+1)%ps.length]),0)/2;
export function containsPoint(ps,p){let inside=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){const a=ps[i],b=ps[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}
function stableKey(edges){
  let seq=edges.map(e=>e.wall.id+':'+e.side).filter((v,i,a)=>v!==a[(i+a.length-1)%a.length]);
  if(!seq.length)seq=[edges[0].wall.id+':'+edges[0].side];
  return 'room:'+seq.map((_,i)=>JSON.stringify(seq.slice(i).concat(seq.slice(0,i)))).sort()[0];
}
/** Build a planar graph split at T-junctions and crossings, remove bridges, then
 * traverse bounded faces. Closed centreline paths are required; gaps stay open. */
export function detectRooms(level){
  const walls=level.walls,ts=walls.map(()=>[0,1]);
  for(let i=0;i<walls.length;i++)for(let j=i+1;j<walls.length;j++){
    const a=walls[i],b=walls[j],r=sub(a.b,a.a),s=sub(b.b,b.a),q=sub(b.a,a.a),d=cross(r,s);
    if(Math.abs(d)>1e-8){const t=cross(q,s)/d,u=cross(q,r)/d;if(t>=-1e-8&&t<=1+1e-8&&u>=-1e-8&&u<=1+1e-8){ts[i].push(clamp(t));ts[j].push(clamp(u));}}
    else if(Math.abs(cross(q,r))<1e-5){for(const p of [b.a,b.b]){const t=dot(sub(p,a.a),r)/dot(r,r);if(t>0&&t<1)ts[i].push(t);}for(const p of [a.a,a.b]){const t=dot(sub(p,b.a),s)/dot(s,s);if(t>0&&t<1)ts[j].push(t);}}
  }
  const nodes=new Map(),edges=[],pairs=new Set();
  function node(p){const k=key(p);if(!nodes.has(k))nodes.set(k,{p,edges:[]});return nodes.get(k);}
  walls.forEach((w,i)=>{const t=ts[i].sort((a,b)=>a-b).filter((v,j,a)=>!j||v-a[j-1]>1e-8);for(let j=1;j<t.length;j++){
    const a=node(point(w,t[j-1])),b=node(point(w,t[j]));if(a===b)continue;const pair=[key(a.p),key(b.p)].sort().join('|');if(pairs.has(pair))continue;pairs.add(pair);
    const e={from:a,to:b,wall:w,side:'left'},f={from:b,to:a,wall:w,side:'right'};e.reverse=f;f.reverse=e;a.edges.push(e);b.edges.push(f);edges.push(e,f);
  }});
  let clock=0;function dfs(n,parent){n.disc=n.low=++clock;for(const e of n.edges){if(e===parent)continue;const next=e.to;if(!next.disc){dfs(next,e.reverse);n.low=Math.min(n.low,next.low);if(next.low>n.disc)e.bridge=e.reverse.bridge=true;}else n.low=Math.min(n.low,next.disc);}}
  for(const n of nodes.values())if(!n.disc)dfs(n,null);
  for(const n of nodes.values())n.edges=n.edges.filter(e=>!e.bridge).sort((a,b)=>Math.atan2(a.to.p.y-n.p.y,a.to.p.x-n.p.x)-Math.atan2(b.to.p.y-n.p.y,b.to.p.x-n.p.x));
  const result=[];let footprints;
  for(const start of edges){if(start.used||start.bridge)continue;let e=start,cycle=[];do{e.used=true;cycle.push(e);const list=e.to.edges;e=list[(list.indexOf(e.reverse)+list.length-1)%list.length];}while(e!==start&&!e.used);
    if(e!==start||cycle.length<3)continue;
    const points=cycle.map(e=>e.from.p),a=area(points);if(a<=1)continue;
    const inner=innerRoomBoundary(cycle);if(!inner)continue;
    const id=stableKey(cycle),label=level.labels?.find(l=>containsPoint(inner.points,l));
    const boundaryIds=new Set(cycle.map(e=>e.wall.id));
    const internal=walls.filter(w=>!boundaryIds.has(w.id));
    if(internal.length)footprints??=wallFootprints(walls);
    const netArea=internal.length?netRoomArea(inner,internal.flatMap(w=>footprints.get(w.id)||[])):inner.area;
    result.push({id,points:inner.points,centrelinePoints:points,area:netArea,centrelineArea:a,segments:inner.segments,name:label?.name||'',walls:[...new Map(cycle.map(e=>[e.wall.id+':'+e.side,{wallId:e.wall.id,side:e.side}])).values()]});
  }
  result.sort((a,b)=>a.id.localeCompare(b.id));return result.map((r,i)=>({...r,name:r.name||'Room '+(i+1)}));
}

export const DEFAULT_COLUMN_FINISH={material:'paint',color:'#7d9196'};
export function columnFinish(c){return c.finish??DEFAULT_COLUMN_FINISH;}
export function setColumnFinish(c,finish){if(!validWallFinish(finish))throw Error('Invalid column finish');c.finish={...finish};}
