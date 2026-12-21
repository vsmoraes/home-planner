import {detectRooms,containsPoint} from './interior.mjs';
import {footprint} from './furniture.mjs';
import {bounds} from './model.mjs';
export const RENDER_QUALITIES=Object.freeze({
 draft:{label:'Draft',width:1280,height:720,shadowSize:1024,detail:false},
 high:{label:'High',width:1920,height:1080,shadowSize:2048,detail:true},
 qhd:{label:'QHD',width:2560,height:1440,shadowSize:2048,detail:true},
 ultra:{label:'Ultra',width:3840,height:2160,shadowSize:2048,detail:true}
});
export const LIGHT_SCENARIOS=Object.freeze({
 day:{label:'Daylight',sky:0xffffff,ground:0xb6a28e,ambient:1.55,sun:3.0,sunColor:0xfff0d7,fill:.55,window:32,lamp:0,exposure:1.05,background:0xe8e5de,environment:.75},
 evening:{label:'Evening',sky:0xffdab4,ground:0x9b8270,ambient:.65,sun:1.35,sunColor:0xffae6d,fill:.32,window:13,lamp:24,exposure:1.13,background:0xc9b6ad,environment:.65},
 night:{label:'Night',sky:0xb7c9fa,ground:0x74675e,ambient:.27,sun:.08,sunColor:0xa8bcff,fill:.18,window:2,lamp:45,exposure:1.15,background:0x333b50,environment:.38}
});
export const slug=s=>String(s||'home').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase().slice(0,64)||'home';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const segmentDistance=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return dist(p,{x:a.x+dx*t,y:a.y+dy*t});};
const clearance=(p,poly)=>Math.min(...poly.map((a,i)=>segmentDistance(p,a,poly[(i+1)%poly.length])));
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const mean=ps=>({x:ps.reduce((s,p)=>s+p.x,0)/ps.length,y:ps.reduce((s,p)=>s+p.y,0)/ps.length});
const roomHeight=(level,r)=>Math.min(2700,...r.walls.map(s=>level.walls.find(w=>w.id===s.wallId)?.height||2700));
const safePoint=(p,poly,obstacles,gap)=>containsPoint(poly,p)&&clearance(p,poly)>=gap&&obstacles.every(o=>!containsPoint(o,p)&&clearance(p,o)>=60);
/** Interior cameras are chosen from the actual polygon, not the room's
 * bounding box. Tall objects are excluded as camera positions and penalized
 * as sight-line obstructions. All coordinates remain canonical millimetres. */
export function roomViews(level,room,count=2){
 const poly=room.points;if(poly.length<3)return [];
 const xs=poly.map(p=>p.x),ys=poly.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 const h=roomHeight(level,room),eye=Math.max(150,Math.min(1600,h-180)),targetHeight=Math.min(1150,eye*.8),gap=Math.min(230,Math.min(maxX-minX,maxY-minY)*.18);
 const obstacles=[...(level.furniture||[]),...level.columns].filter(o=>(o.elevation||0)<eye+100&&(o.elevation||0)+o.height>eye-100).map(footprint).filter(o=>Math.max(...o.map(p=>p.x))>=minX&&Math.min(...o.map(p=>p.x))<=maxX&&Math.max(...o.map(p=>p.y))>=minY&&Math.min(...o.map(p=>p.y))<=maxY);
 const samples=[mean(poly)];for(let i=1;i<=10;i++)for(let j=1;j<=10;j++)samples.push({x:minX+(maxX-minX)*i/11,y:minY+(maxY-minY)*j/11});
 const positions=samples.filter(p=>safePoint(p,poly,obstacles,gap));
 if(!positions.length)return [];
 const targets=samples.filter(p=>containsPoint(poly,p)&&clearance(p,poly)>gap*.6);
 const candidates=[];
 for(const a of positions)for(const b of targets){
  const d=dist(a,b);if(d<Math.min(800,Math.min(maxX-minX,maxY-minY)*.3))continue;
  const line=Array.from({length:8},(_,i)=>lerp(a,b,(i+1)/9));
  if(!line.every(p=>containsPoint(poly,p)))continue;
  const blocked=line.filter(p=>obstacles.some(o=>containsPoint(o,p))).length;
  candidates.push({a,b,score:d-blocked*420-1.1*clearance(a,poly)});
 }
 candidates.sort((a,b)=>b.score-a.score);
 const chosen=[];
 for(const v of candidates){
  if(chosen.some(o=>dist(o.a,v.a)<Math.min(1000,Math.max(maxX-minX,maxY-minY)*.35)))continue;
  chosen.push(v);if(chosen.length>=count)break;
 }
 return chosen.map((v,i)=>({kind:'room',roomId:room.id,name:room.name+' · view '+(i+1),position:[v.a.x,eye,v.a.y],target:[v.b.x,targetHeight,v.b.y],fov:66,cutaway:false}));
}
export function overviewView(level,aspect=16/9){
 const b=bounds(level),height=Math.max(2700,...level.walls.map(w=>w.height),...(level.furniture||[]).map(o=>o.height+o.elevation));
 const target=[b.x+b.width/2,height*.27,b.y+b.height/2],radius=Math.hypot(b.width,b.height,height)/2;
 const fov=42,half=Math.atan(Math.tan(fov*Math.PI/360)*Math.min(1,aspect)),distance=radius/Math.sin(half)*1.12;
 const d=[.70,1.3,1.05],n=Math.hypot(...d);
 return {kind:'overview',name:'Entire home',position:target.map((v,i)=>v+d[i]/n*distance),target,fov,cutaway:true};
}
export function renderViews(level,{scope='current',roomId,current,aspect=16/9}={}){
 const rooms=detectRooms(level).sort((a,b)=>a.name.localeCompare(b.name));
 if(scope==='current')return current?[{...current,name:'Current camera',kind:'current'}]:[overviewView(level,aspect)];
 if(scope==='overview')return [overviewView(level,aspect)];
 if(scope==='room'){const room=rooms.find(r=>r.id===roomId);return room?roomViews(level,room,3):[];}
 if(scope==='all')return [overviewView(level,aspect),...rooms.flatMap(r=>roomViews(level,r,2))];
 return [];
}
export function imageName(project,view,index,lighting){return slug(project)+'-'+String(index+1).padStart(2,'0')+'-'+slug(view.name)+'-'+slug(lighting)+'.png';}
