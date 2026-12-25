import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as M from '../src/domain/model.mjs';
import {wallGeometry,sceneGeometry} from '../src/domain/geometry3d.mjs';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('wall solid uses exact millimetre height, thickness and flush centreline ends',()=>{
 const w=M.wall({x:100,y:200},{x:4100,y:200},150,3100);
 const parts=wallGeometry(w,[]);const body=parts[0];
 close(body.x,2100);close(body.z,200);close(body.y,1550);close(body.width,4000);close(body.height,3100);close(body.depth,150);
 close(parts.reduce((v,p)=>v+p.width,0),4000);
});
test('door and window apertures remove real wall volume at correct sill and head heights',()=>{
 const w=M.wall({x:0,y:0},{x:6000,y:0},200,2700);
 const door=M.createOpening(w,'door',1500,900);
 const win=M.createOpening(w,'window',4200,1200);
 const parts=wallGeometry(w,[door,win]);
 const solid=parts.filter(p=>p.kind==='wall');
 const volume=solid.reduce((sum,p)=>sum+p.width*p.height*p.depth,0);
 close(volume,(6000*2700-900*2100-1200*1200)*200);
 assert.ok(solid.some(p=>p.x===4200&&p.y===450&&p.height===900));
 assert.ok(solid.some(p=>p.x===1500&&p.y===2400&&p.height===600));
 assert.equal(parts.filter(p=>p.kind==='glass').length,1);
 assert.equal(parts.filter(p=>p.kind==='door').length,1);
});
test('angled wall uses existing 2D endpoints and opening offset',()=>{
 const w=M.wall({x:1000,y:-1000},{x:4000,y:3000},180,2800);
 const d=M.createOpening(w,'door',2500,1000);const parts=wallGeometry(w,[d]);
 const lintel=parts.find(p=>p.kind==='wall'&&p.width===1000);
 close(lintel.x,2500);close(lintel.z,1000);close(lintel.rotation,-Math.atan2(4,3));
});
test('columns use saved position, depth, width, rotation and height; projection is read only',()=>{
 const p=M.sample(),l=p.levels[0],c=l.columns[0];c.rotation=35;c.height=3200;c.depth=620;
 const before=JSON.stringify(p),result=sceneGeometry(l);
 const column=result.geometry.find(x=>x.kind==='column'&&x.id===c.id);
 close(column.x,c.x);close(column.z,c.y);close(column.width,c.width);close(column.depth,620);close(column.height,3200);close(column.rotation,-35*Math.PI/180);
 assert.equal(JSON.stringify(p),before);p.unit='imperial';
 assert.deepEqual(sceneGeometry(l),result);
});
test('blank plan renders safely without building geometry',()=>{const r=sceneGeometry(M.blank().levels[0]);assert.equal(r.geometry.length,0);assert.equal(r.height,0);assert.ok(r.bounds.width>0);});

