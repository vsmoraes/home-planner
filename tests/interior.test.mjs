import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as M from '../src/domain/model.mjs';
import * as I from '../src/domain/interior.mjs';
import {wallGeometry,sceneGeometry} from '../src/domain/geometry3d.mjs';
const roomWalls=(x=0,y=0,w=6000,h=4000)=>[[x,y,x+w,y],[x+w,y,x+w,y+h],[x+w,y+h,x,y+h],[x,y+h,x,y]].map(([ax,ay,bx,by])=>M.wall({x:ax,y:ay},{x:bx,y:by}));
test('room recognition splits T junctions, sample has five named rooms',()=>{
 const l=M.sample().levels[0],rs=I.detectRooms(l);
 assert.equal(rs.length,5);assert.equal(rs.reduce((a,r)=>a+r.centrelineArea,0),9800*7000);
 assert.ok(rs.every(r=>r.area<r.centrelineArea));assert.ok(rs.some(r=>r.name==='Kitchen'));assert.ok(rs.every(r=>r.walls.length===4));
});
test('closed concave, crossing and dangling walls produce bounded faces; open plan has none',()=>{
 const l=M.blank().levels[0];l.walls=roomWalls();
 l.walls.push(M.wall({x:3000,y:0},{x:3000,y:4000}),M.wall({x:0,y:2000},{x:6000,y:2000}),M.wall({x:1000,y:0},{x:1000,y:1000}));
 const r=I.detectRooms(l);assert.equal(r.length,4);assert.equal(r.filter(r=>r.area===5272500).length,3);assert.ok(r.some(r=>Math.abs(r.area-(5272500-925*150))<.001));
 l.walls=roomWalls().slice(0,3);assert.equal(I.detectRooms(l).length,0);
 l.walls=[[0,0,4000,0],[4000,0,4000,2000],[4000,2000,2000,2000],[2000,2000,2000,4000],[2000,4000,0,4000],[0,4000,0,0]].map(([ax,ay,bx,by])=>M.wall({x:ax,y:ay},{x:bx,y:by}));
 assert.equal(I.detectRooms(l)[0].area,10822500);
});
test('room IDs survive repositioning without topology changes; independent face finishes survive round trip',()=>{
 const p=M.blank(),l=p.levels[0];l.walls=roomWalls();const r=I.detectRooms(l)[0];
 I.setFloorFinish(l,r.id,{material:'tile',color:'#abcdef',scale:600,rotation:90});
 I.setWallFinish(l.walls[0],'left',{color:'#123456',material:'brick'});
 I.setWallFinish(l.walls[0],'right',{color:'#aabbcc',material:'satin'});
 const reloaded=M.validateProject(JSON.parse(JSON.stringify(p)));
 assert.deepEqual(reloaded,p);assert.equal(I.wallFinish(reloaded.levels[0].walls[0],'right').color,'#aabbcc');
 for(const w of l.walls){w.a.x+=300;w.b.x+=300;}
 assert.equal(I.detectRooms(l)[0].id,r.id);assert.equal(I.floorFinish(l,r.id).material,'tile');
 const snap=M.clone(p);I.setFloorFinish(l,r.id,{...I.DEFAULT_FLOOR});assert.equal(I.floorFinish(snap.levels[0],r.id).material,'tile');
});
test('cutout removes solid without window/door mesh, rejects overlaps, prevents invalid wall resize',()=>{
 const p=M.blank(),l=p.levels[0],w=roomWalls()[0];l.walls=[w];
 const o={kind:'cutout',id:M.uid(),wallId:w.id,offset:3000,width:1600,height:1000,sill:900,shape:'rectangle'};
 assert.ok(M.validOpening(l,o));l.openings.push(o);
 const parts=wallGeometry(w,l.openings);assert.ok(parts.every(p=>p.kind==='wall'));
 assert.ok(Math.abs(parts.reduce((v,p)=>v+p.width*p.height*p.depth,0)-(6000*2700-1600*1000)*150)<1e-6);
 assert.equal(M.validOpening(l,M.createOpening(w,'window',3100,1200)),false);
 assert.equal(M.canReplaceWall(l,{...w,height:1800}),false);
 assert.deepEqual(M.validateProject(p),p);
 M.removeElement(l,w.id);assert.equal(l.openings.length,0);
});
test('arch uses curved head and rejects invalid geometry',()=>{
 const w=roomWalls()[0],l={walls:[w],openings:[]};
 const o={kind:'cutout',id:'arch',wallId:w.id,offset:3000,width:1800,height:1800,sill:0,shape:'arch'};
 assert.ok(M.validOpening(l,o));assert.equal(M.validOpening(l,{...o,height:500}),false);
 const parts=wallGeometry(w,[o]);assert.ok(parts.length>32);assert.ok(parts.every(p=>p.kind==='wall'));
 const heads=parts.filter(p=>p.width<100);assert.ok(heads.some(p=>p.height>1500)&&heads.some(p=>p.height<1000));
});
test('legacy plans remain valid, invalid or malicious finish fields are rejected',()=>{
 const p=M.sample();assert.deepEqual(M.validateProject(p),p);
 const l=p.levels[0];l.walls[0].finishes={left:{material:'paint',color:'not a color'}};assert.throws(()=>M.validateProject(p));
 delete l.walls[0].finishes;l.roomFinishes={'room:bad':{material:'tile',color:'#ffffff',scale:0,rotation:0}};assert.throws(()=>M.validateProject(p));
});
test('window and cutout vertical movement clamps to the wall, snaps and preserves other geometry',()=>{
 const p=M.sample(),l=p.levels[0],o=l.openings.find(o=>o.kind==='window'),w=l.walls.find(w=>w.id===o.wallId);
 const before=M.clone(o);const raised=M.openingElevation(l,o.id,1009,50);
 assert.equal(raised.sill,1000);assert.deepEqual({...raised,sill:before.sill},before);assert.deepEqual(o,before);
 assert.equal(M.openingElevation(l,o.id,-500).sill,0);
 assert.equal(M.openingElevation(l,o.id,10000).sill,w.height-o.height);
 const door=l.openings.find(o=>o.kind==='door');assert.equal(M.openingElevation(l,door.id,400),null);
 assert.equal(M.openingElevation(l,o.id,NaN),null);
 const cut={kind:'cutout',id:M.uid(),wallId:w.id,offset:600,width:500,height:900,sill:500,shape:'rectangle'};l.openings.push(cut);
 const moved=M.openingElevation(l,cut.id,1405,50);assert.equal(moved.sill,1400);assert.equal(moved.offset,cut.offset);
 assert.ok(M.validOpening(l,moved));Object.assign(cut,moved);
 assert.deepEqual(M.validateProject(p),p);
});
test('raising a window shifts its 3D frame and aperture by exact millimetres',()=>{
 const p=M.sample(),l=p.levels[0],o=l.openings.find(o=>o.kind==='window'),w=l.walls.find(w=>w.id===o.wallId);
 const before=wallGeometry(w,l.openings).find(x=>x.kind==='glass'&&x.id===o.id);
 Object.assign(o,M.openingElevation(l,o.id,o.sill+200));
 const after=wallGeometry(w,l.openings).find(x=>x.kind==='glass'&&x.id===o.id);
 assert.equal(after.y-before.y,200);assert.equal(after.width,before.width);assert.equal(after.height,before.height);
});
test('window and door resize can be committed independently, invalid dimensions are rejected',()=>{
 const p=M.sample(),l=p.levels[0],window=l.openings.find(o=>o.kind==='window'),door=l.openings.find(o=>o.kind==='door');
 const w=M.resizedOpening(l,window.id,{width:1500,height:1000}),d=M.resizedOpening(l,door.id,{width:800,height:2200});
 assert.equal(w.width,1500);assert.equal(d.height,2200);assert.equal(d.sill,0);
 assert.equal(M.resizedOpening(l,door.id,{height:3000}),null);assert.equal(M.resizedOpening(l,window.id,{width:-10}),null);
 Object.assign(window,w);Object.assign(door,d);assert.deepEqual(M.validateProject(p),p);
});
test('column dimensions and wall-style finishes preserve legacy defaults and JSON roundtrip',()=>{
 const p=M.sample(),l=p.levels[0],c=l.columns[0];
 assert.equal(I.columnFinish(c).color,'#7d9196');assert.equal(M.resizedColumn(c,{depth:0}),null);
 Object.assign(c,M.resizedColumn(c,{width:450,depth:500,height:3000}));
 I.setColumnFinish(c,{material:'brick',color:'#49677c'});
 assert.equal(I.columnFinish(c).material,'brick');assert.deepEqual(M.validateProject(p),p);
 const solid=sceneGeometry(l).geometry.find(o=>o.id===c.id);assert.equal(solid.width,450);assert.equal(solid.height,3000);
 c.finish.color='invalid';assert.throws(()=>M.validateProject(p));
});
test('one-click cutout creation chooses available wall space and rejects a fully blocked wall',()=>{
 const l=M.sample().levels[0],w=l.walls[0],o=M.defaultCutout(l,w);assert.ok(o&&M.validOpening(l,o));l.openings.push(o);
 assert.ok(M.defaultCutout(l,w));const blank=M.blank().levels[0],wall=M.wall({x:0,y:0},{x:1000,y:0});blank.walls.push(wall);blank.openings.push(M.createOpening(wall,'door',500,1000));assert.equal(M.defaultCutout(blank,wall),null);
});

