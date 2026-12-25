import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as M from '../src/domain/model.mjs';
import * as F from '../src/domain/furniture.mjs';
import {groupIds,toggleIds,translationPatches,rotationPatches,alignmentPatches,clearanceGuides,precisionMove,surfaceMount,roomContains} from '../src/domain/precision-design.mjs';
const level=()=>M.blank().levels[0];
const item=(id,x,y,product='dining-chair')=>F.createFurniture(F.getProduct(product),x,y,id);
test('clearances measure actual wall face and neighboring furniture in millimeters',()=>{
 const l=level(),a=item('a',1000,1000),b=item('b',2000,1000),w=M.wall({x:0,y:-1000},{x:0,y:4000});
 l.walls=[w];l.furniture=[a,b];const guides=clearanceGuides(l,a);
 assert.equal(guides.find(g=>g.id===w.id).distance,685);
 assert.equal(guides.find(g=>g.id==='b').distance,520);
 assert.ok(!clearanceGuides(l,a,{exclude:['b']}).some(g=>g.id==='b'));
});
test('parallel center alignment works over gaps and shift bypass retains movement increments',()=>{
 const l=level(),a=item('a',1000,1000),b=item('b',1030,2600);l.furniture=[a,b];
 assert.equal(precisionMove(l,a,1010,1000).patch.x,1030);
 assert.equal(precisionMove(l,a,1010,1000,{magnet:false}).patch.x,1010);
});
test('countertop placement respects fitting host height and shift disable',()=>{
 const l=level(),desk=item('desk',1000,1000,'desk'),laptop=item('laptop',0,0,'laptop');desk.height=1100;l.furniture=[desk,laptop];
 assert.equal(surfaceMount(l,laptop,{x:1000,y:1000}).elevation,1100);
 assert.deepEqual(surfaceMount(l,laptop,{x:1000,y:1000},{magnet:false}),{x:1000,y:1000});
 assert.deepEqual(surfaceMount(l,laptop,{x:4000,y:1000}),{x:4000,y:1000});
});
test('groups are persistent compatible metadata and locked objects block atomic transforms',()=>{
 const l=level(),a=item('a',1000,1000),b=item('b',2000,1000);a.groupId=b.groupId='g';l.furniture=[a,b];
 assert.deepEqual(groupIds(l,'a'),['a','b']);assert.deepEqual(toggleIds(l,['a','b'],'a'),[]);
 assert.ok(F.validFurniture(a));assert.ok(!F.validFurniture({...a,locked:'true'}));
 assert.deepEqual(translationPatches([a,b],10,0).map(p=>p.x),[1010,2010]);
 const rotated=rotationPatches([a,b],90);assert.equal(rotated[0].x,1500);assert.equal(rotated[1].y-rotated[0].y,1000);
 assert.equal(alignmentPatches([a,b],'left')[1].x,1000);
 b.locked=true;assert.deepEqual(translationPatches([a,b],10,0),[]);assert.deepEqual(rotationPatches([a,b],90),[]);
});
test('room focus uses object footprints and tolerates a missing selection',()=>{
 const r={points:[{x:0,y:0},{x:2000,y:0},{x:2000,y:2000},{x:0,y:2000}]};
 assert.ok(roomContains(r,item('a',1000,1000)));assert.ok(!roomContains(r,item('b',4000,4000)));assert.ok(!roomContains(r,null));
});

