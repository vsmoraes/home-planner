import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as M from '../src/domain/model.mjs';
import {sceneGeometry} from '../src/domain/geometry3d.mjs';
import {exposedBoxFaces,sceneKey,clipRange} from '../src/rendering/surfaces.mjs';
const box=(x,z,width,depth,rotation=0)=>({kind:'wall',x,y:50,z,width,height:100,depth,rotation});
const area=face=>{
 const p=face.vertices.map(v=>v.position),a=p[0];let total=0;
 for(let i=1;i<p.length-1;i++){const u=p[i].map((x,j)=>x-a[j]),v=p[i+1].map((x,j)=>x-a[j]);total+=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;}
 return total;
};
const areaOf=(faces,index)=>faces.flat().filter(f=>index===undefined||f.materialIndex===index).reduce((s,f)=>s+area(f),0);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-4,`${a} != ${b}`);
test('adjacent wall blocks remove both internal end faces and preserve external dimensions',()=>{
 const faces=exposedBoxFaces([box(50,0,100,20),box(150,0,100,20)]);
 assert.equal(faces[0].some(f=>f.materialIndex===0),false);
 assert.equal(faces[1].some(f=>f.materialIndex===1),false);
 near(areaOf(faces),2*(200*100+200*20+100*20));
});
test('overlapping wall and column tops have one stable owner including rotated joins',()=>{
 const a=box(0,0,200,40),b=box(0,0,200,40,Math.PI/2);
 const faces=exposedBoxFaces([a,b]);
 near(areaOf(faces,2),2*200*40-40*40);
 near(areaOf(faces,3),2*200*40-40*40);
 const duplicate=exposedBoxFaces([a,{...a,kind:'column'}]);
 near(areaOf(duplicate),2*(200*100+200*40+100*40));
 assert.equal(duplicate[1].length,0);
 const oblique=exposedBoxFaces([a,box(0,0,200,40,Math.PI/4)]);
 near(areaOf(oblique,2),2*200*40-40*40/Math.sin(Math.PI/4));
});
test('partially overlapping unequal wall heights preserve exposed upper cap and side',()=>{
 const a=box(0,0,200,40),b={...box(0,0,40,200),height:200,y:100};
 const faces=exposedBoxFaces([a,b]);
 near(areaOf(faces,2),200*40-40*40+40*200);
});
test('render face clipping preserves full opening geometry and original material mapping',()=>{
 const l=M.blank().levels[0],w=M.wall({x:0,y:0},{x:6000,y:0},200,2700);
 l.walls.push(w);l.openings.push({...M.createOpening(w,'cutout',2500,1000),sill:500,height:1200});
 const before=JSON.stringify(l),{geometry}=sceneGeometry(l),faces=exposedBoxFaces(geometry);
 near(areaOf(faces,4),6000*2700-1000*1200);
 near(areaOf(faces,5),6000*2700-1000*1200);
 assert.equal(JSON.stringify(l),before);
 for(const face of faces.flat())for(const {position,uv} of face.vertices){assert.ok(position.every(Number.isFinite));assert.ok(uv.every(x=>x>=-1e-6&&x<=1+1e-6));}
});
test('scene cache ignores project unit and defaults but reacts to geometry and finishes',()=>{
 const p=M.sample(),l=p.levels[0],key=sceneKey(l);
 p.unit='imperial';p.grid=500;p.defaultHeight=3000;
 assert.equal(sceneKey(l),key);
 l.walls[0].height+=100;assert.notEqual(sceneKey(l),key);
 l.walls[0].height-=100;l.walls[0].finishes={left:{color:'#ff0000',material:'paint'}};
 assert.notEqual(sceneKey(l),key);
});
test('camera depth range stays tight with near and distant viewpoints',()=>{
 const close=clipRange(12,1),far=clipRange(12,180);
 assert.ok(close.near>=.025&&close.far<50);
 assert.ok(far.near>150&&far.far>180&&far.far/far.near<2);
});

