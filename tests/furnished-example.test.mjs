import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as M from '../src/domain/model.mjs';
import * as I from '../src/domain/interior.mjs';
import * as F from '../src/domain/furniture.mjs';
import {sceneGeometry} from '../src/domain/geometry3d.mjs';
import {readFileSync} from 'node:fs';

const expected={
 'Living / dining / kitchen':['sofa-3','coffee-table','armchair','television','table-small','dining-chair','range','hood','sink','fridge','dishwasher','microwave','cabinet-base','cabinet-wall'],
 'Primary bedroom':['bed-double','nightstand','wardrobe-wide','dresser','table-lamp'],
 'Bedroom 2':['bed-single','wardrobe','desk-small','office-chair','monitor'],
 'Entrance hall':['bookcase','pendant'],
 'Home office':['desk','office-chair','monitor','bookcase','filing-cabinet'],
 'Main bathroom':['bath','toilet','vanity','mirror'],
 'Laundry':['washer','dryer','utility-sink','laundry-shelf','laundry-basket'],
 'Shower room':['shower-walkin','shower-system','toilet','bidet','vanity-floating','mirror']
};
test('furnished example is a valid 100 m² net-area plan with eight complete spaces',()=>{
 const p=M.furnishedSample(),l=p.levels[0],rs=I.detectRooms(l);
 assert.equal(rs.length,8);assert.ok(Math.abs(rs.reduce((a,r)=>a+r.area,0)/1e6-100)<.01);
 assert.equal(l.furniture.length,80);assert.ok(l.walls.every(w=>M.canPlaceWall(l,w)));
 assert.ok(l.openings.every(o=>M.canPlaceOpening(l,o)));
 assert.equal(l.openings.filter(o=>o.kind==='door').length,7);
 assert.equal(l.openings.filter(o=>o.kind==='window').length,9);
 assert.ok(l.openings.some(o=>o.kind==='cutout'&&o.sill===0));
 for(const r of rs){
  assert.ok(expected[r.name],r.name);
  const items=l.furniture.filter(f=>I.containsPoint(r.points,f));
  for(const id of expected[r.name])assert.ok(items.some(f=>f.product===id),r.name+' missing '+id);
  assert.ok(I.validFloorFinish(l.roomFinishes[r.id]));
 }
 assert.deepEqual(M.validateProject(JSON.parse(JSON.stringify(p))),p);
 assert.ok(sceneGeometry(l).geometry.length>0);
});
test('all showcase objects fit inside rooms and have no unintended collisions',()=>{
 const l=M.furnishedSample().levels[0],rs=I.detectRooms(l);
 for(const f of l.furniture){
  assert.ok(F.validFurniture(f),f.product);
  assert.ok(rs.some(r=>F.footprint(f).every(pt=>F.insideRoom(pt,r.points))),f.product+' outside room');
  assert.deepEqual(F.collisions(l,f),[],f.product+' overlaps another object or wall');
  assert.ok(f.elevation+f.height<=2700,f.product+' above ceiling');
 }
});
test('each door swing is clear of furniture, including the entry and both bathrooms',()=>{
 const l=M.furnishedSample().levels[0];
 for(const d of l.openings.filter(o=>o.kind==='door')){
  const w=l.walls.find(w=>w.id===d.wallId);
  const hinge=M.at(w,d.offset+(d.hinge==='end'?1:-1)*d.width/2);
  const a=M.angle(w),dir=d.hinge==='end'?-1:1;
  for(let deg=0;deg<=90;deg+=5){
   const t=deg*Math.PI/180,u=dir*Math.cos(t),v=d.swing*Math.sin(t);
   const dx=Math.cos(a)*u-Math.sin(a)*v,dy=Math.sin(a)*u+Math.cos(a)*v;
   const leaf={x:hinge.x+dx*d.width/2,y:hinge.y+dy*d.width/2,width:d.width,depth:40,height:d.height,elevation:0,rotation:Math.atan2(dy,dx)*180/Math.PI};
   assert.ok(!l.furniture.some(f=>F.overlaps(leaf,f)), 'door swing blocked at '+hinge.x+','+hinge.y+' / '+deg);
  }
 }
});
test('new sample projects have independent identities and are used by Load example',()=>{
 const a=M.furnishedSample(),b=M.furnishedSample();
 assert.notEqual(a.id,b.id);assert.notEqual(a.levels[0].walls[0].id,b.levels[0].walls[0].id);
 assert.notEqual(a.levels[0].furniture[0].id,b.levels[0].furniture[0].id);
 a.levels[0].furniture[0].x+=100;assert.notEqual(a.levels[0].furniture[0].x,b.levels[0].furniture[0].x);
 const app=readFileSync(new URL('../src/app.mts',import.meta.url),'utf8');
 assert.match(app.replace(/\s+/g,''),/project=useExample\?M\.furnishedSample\(\):M\.blank\(\)/);
 assert.match(app.replace(/\s+/g,''),/stored\?M\.validateProject\(JSON\.parse\(stored\)\):M\.furnishedSample\(\)/);
});

test('wall-backed furnishings in the example make exact rear contact with an inner wall face',()=>{
 const l=M.furnishedSample().levels[0];
 const backed=new Set(['sofa-3','tv-console','art','range','hood','dishwasher','sink','fridge','cabinet-wall','cabinet-base','curtain','bed-double','bed-single','nightstand','wardrobe','wardrobe-wide','dresser','desk-small','bookcase','desk','filing-cabinet','bath','toilet','vanity','mirror','washer','dryer','utility-sink','laundry-shelf','shower-walkin','shower-system','bidet','vanity-floating']);
 for(const f of l.furniture.filter(f=>backed.has(f.product))){
  const back=F.footprint(f).slice(0,2);
  assert.ok(l.walls.some(w=>back.every(pt=>Math.abs(M.projectPoint(w,pt).distance-w.thickness/2)<.001)), f.product+' has a rear gap');
 }
});

