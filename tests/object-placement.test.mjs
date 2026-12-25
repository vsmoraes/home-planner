import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as M from '../src/domain/model.mjs';
import * as F from '../src/domain/furniture.mjs';
import {detectRooms} from '../src/domain/interior.mjs';
import {objectFocusDistance} from '../src/rendering/object-transform.mjs';
const make=(id,x,y,key)=>F.createFurniture(F.getProduct(id),x,y,key);
const insert=(l,id,anchor,grid=0)=>{
 const p=F.getProduct(id),pos=F.findPlacement(l,p,detectRooms(l),anchor,grid,{nearView:true});
 return {...make(id,pos.x,pos.y,'new'),...pos};
};
test('near-view insertion uses the viewed room rather than the first catalogue room',()=>{
 const l=M.sample().levels[0],anchor={x:7800,y:5300},o=insert(l,'dining-chair',anchor,250);
 assert.ok(Math.hypot(o.x-anchor.x,o.y-anchor.y)<300);
 const bed=insert(l,'bed-double',anchor,250),room=detectRooms(l).find(r=>F.insideRoom(anchor,r.points));
 assert.ok(F.footprint(bed).every(p=>F.insideRoom(p,room.points)));
 assert.deepEqual(F.collisions(l,bed),[]);
});
test('busy near-view placement finds free space without changing the saved plan',()=>{
 const l=M.sample().levels[0],anchor={x:7800,y:5300};l.furniture=[make('dining-chair',7800,5300,'occupied')];
 const snapshot=JSON.stringify(l),o=insert(l,'dining-chair',anchor,250);
 assert.deepEqual(F.collisions(l,o),[]);assert.ok(Math.hypot(o.x-anchor.x,o.y-anchor.y)<1500);
 assert.equal(JSON.stringify(l),snapshot);
});
test('inset fixtures use nearest compatible host instead of storage order',()=>{
 const l=M.blank().levels[0];l.furniture=[make('cabinet-base',0,0,'far'),make('cabinet-base',8000,2000,'near')];
 const o=insert(l,'sink-single',{x:8200,y:2200});
 assert.equal(o.x,8000);assert.equal(o.y,2000);assert.equal(o.elevation,700);assert.deepEqual(F.collisions(l,o),[]);
});
test('empty plans use view target and respect grid snapping',()=>{
 const l=M.blank().levels[0],anchor={x:1740,y:2260},o=insert(l,'dining-chair',anchor,250);
 assert.equal(o.x,1750);assert.equal(o.y,2250);
});
test('focus framing fits a selected object on narrow mobile and desktop, without zooming out tiny objects unnecessarily',()=>{
 const o={width:2000,depth:900,height:800};
 const wide=objectFocusDistance(o,{aspect:1.6,current:30}),portrait=objectFocusDistance(o,{aspect:.5,current:30});
 assert.ok(portrait>wide);assert.ok(portrait<30);
 for(const aspect of [.4,.5,1.6,2.2]){
  const d=objectFocusDistance(o,{aspect,current:30}),half=Math.atan(Math.tan(42*Math.PI/360)*Math.min(1,aspect));
  assert.ok(d*Math.sin(half)>Math.hypot(o.width,o.depth,o.height)/2000);
 }
 assert.equal(objectFocusDistance({width:100,depth:100,height:100},{aspect:1,current:2}),2);
});

