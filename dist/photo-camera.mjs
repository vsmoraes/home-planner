/** Viewpoints are canonical mm coordinates, stored in the project (not in GPU state). */
const finite3=a=>Array.isArray(a)&&a.length===3&&a.every(v=>Number.isFinite(v)&&Math.abs(v)<1e9);
export function validCamera(c){return !!c&&typeof c.id==='string'&&c.id.length<100&&typeof c.name==='string'&&c.name.trim().length>0&&c.name.length<=80&&finite3(c.position)&&finite3(c.target)&&Math.hypot(...c.position.map((v,i)=>v-c.target[i]))>10&&Number.isFinite(c.fov)&&c.fov>=25&&c.fov<=95&&typeof c.cutaway==='boolean';}
export function normalizeCameras(input){
 if(!Array.isArray(input))return [];
 const ids=new Set();return input.filter(c=>validCamera(c)&&!ids.has(c.id)&&ids.add(c.id)).slice(0,40).map(c=>({...c,position:[...c.position],target:[...c.target]}));
}
export function photoView(view,{fov,eyeOffset=0,yaw=0}={}){
 if(!view)return null;const p=[...view.position],t=[...view.target],r=yaw*Math.PI/180,dx=t[0]-p[0],dz=t[2]-p[2];
 p[1]+=eyeOffset;t[1]+=eyeOffset;t[0]=p[0]+dx*Math.cos(r)-dz*Math.sin(r);t[2]=p[2]+dx*Math.sin(r)+dz*Math.cos(r);
 return {...view,position:p,target:t,fov:Number.isFinite(fov)?Math.min(95,Math.max(25,fov)):view.fov};
}
export function savedCamera(view,name,id){
 const c={id,name:String(name).trim().slice(0,80),position:[...view.position],target:[...view.target],fov:view.fov,cutaway:!!view.cutaway};
 if(!validCamera(c))throw Error('Invalid camera viewpoint.');return c;
}
