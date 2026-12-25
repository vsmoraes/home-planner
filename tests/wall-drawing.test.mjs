import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as M from '../src/domain/model.mjs';
import {planWallPlacement,snapDrawingEnd,junctionOptions,resizeJunction} from '../src/domain/wall-drawing.mjs';
import {detectRooms} from '../src/domain/interior.mjs';
import {clearWallSpan} from '../src/domain/room-measurements.mjs';
const p=(x,y)=>({x,y});
const near=(x,y)=>assert.ok(Math.abs(x-y)<.001,`${x} != ${y}`);
function add(l,a,dx,dy,length=5000,thickness=150){
 const result=planWallPlacement(l,{a,b:p(a.x+dx,a.y+dy),requested:length,thickness,height:2700,id:M.uid()});
 assert.ok(!result.error,result.error);l.walls=result.walls;l.openings=result.openings;return result.wall;
}
test('four typed 5m walls close a true 5x5 internal square without losing length at later corners',()=>{
 const l=M.blank().levels[0];
 let a=p(0,0);
 for(const [x,y] of [[5000,0],[0,5000],[-5000,0],[0,-5000]]){
  a=add(l,a,x,y).b;
  for(const w of l.walls)near(clearWallSpan(w,l.walls).length,5000);
 }
 const r=detectRooms(l);assert.equal(r.length,1);near(r[0].area,25e6);
 assert.equal(r[0].segments.length,4);for(const seg of r[0].segments)near(seg.length,5000);
 for(const w of l.walls)near(M.length(w),5150);
});
test('four unequal wall thicknesses still produce an exact 5m clear square',()=>{
 const l=M.blank().levels[0];let a=p(0,0);
 for(const [x,y,t] of [[5000,0,200],[0,5000,100],[-5000,0,250],[0,-5000,175]])a=add(l,a,x,y,5000,t).b;
 const r=detectRooms(l);assert.equal(r.length,1);near(r[0].area,25e6);
 for(const w of l.walls)near(clearWallSpan(w,l.walls).length,5000);
});
test('start extension keeps original openings in place and preserves saved project compatibility',()=>{
 const project=M.blank(),l=project.levels[0],w=add(l,p(0,0),5000,0);
 const o=M.createOpening(w,'window',2000,1200);l.openings.push(o);
 const before=M.at(w,o.offset);
 add(l,w.a,0,5000);
 const updated=l.walls.find(v=>v.id===w.id),opening=l.openings[0];
 near(clearWallSpan(updated,l.walls).length,5000);
 assert.deepEqual(M.at(updated,opening.offset),before);
 assert.deepEqual(M.validateProject(project),project);
});
test('Shift forces horizontal or vertical even when snapping disabled',()=>{
 assert.deepEqual(snapDrawingEnd([],p(1542,143),p(42,43),{shift:true,magnet:false}),p(1542,43));
 assert.deepEqual(snapDrawingEnd([],p(140,1843),p(42,43),{shift:true,magnet:false}),p(42,1843));
});
test('near-orthogonal connection uses exact intersection rather than pulling to nearby endpoint',()=>{
 const a=p(150,0),w=M.wall(p(225,2000),p(-1000,2000));
 const end=snapDrawingEnd([w],p(211,1990),a,{grid:250,tolerance:100,shift:true});
 assert.deepEqual(end,p(150,2000));
 const auto=snapDrawingEnd([w],p(211,1990),a,{grid:250,tolerance:100});assert.deepEqual(auto,end);
});
test('a third wall at a T junction connects straight without extending the existing through wall',()=>{
 const l=M.blank().levels[0],host=M.wall(p(0,0),p(5000,0),200),second=M.wall(p(0,3000),p(5000,3000),200);
 l.walls=[host,second];
 const a=p(2500,0),b=snapDrawingEnd(l.walls,p(2550,3007),a,{tolerance:100,shift:true});
 const result=planWallPlacement(l,{a,b,thickness:150,height:2700,id:'third'});
 assert.ok(!result.error,result.error);assert.deepEqual(result.wall.a,a);assert.deepEqual(result.wall.b,p(2500,3000));near(result.span.length,2800);
 assert.deepEqual(result.walls.slice(0,2),[host,second]);
});
test('a single adjoining junction allowance can be configured by changing its real wall thickness',()=>{
 const l=M.blank().levels[0],first=add(l,p(0,0),5000,0),second=add(l,first.b,0,5000);
 const w=l.walls.find(v=>v.id===first.id);
 assert.equal(junctionOptions(w,l.walls,'b').allowance,75);
 const changed=resizeJunction(l,w,'b',100);assert.equal(changed.id,second.id);assert.equal(changed.thickness,200);
 assert.equal(resizeJunction(l,w,'a',100),null);
});
test('a corner at the far end preserves the existing wall length by sliding the start along a through wall',()=>{
 const l=M.blank().levels[0];
 const through=M.wall(p(-1000,0),p(6000,0),150),target=M.wall(p(0,3150),p(2500,3150),150);
 l.walls=[through,target];
 const r=planWallPlacement(l,{a:p(2500,0),b:p(2500,3150),thickness:150,height:2700,requested:3000,id:'branch'});
 assert.ok(!r.error,r.error);assert.deepEqual(r.wall.a,p(2575,0));assert.deepEqual(r.wall.b,p(2575,3150));
 near(r.span.length,3000);near(clearWallSpan(r.walls.find(w=>w.id===target.id),r.walls).length,2500);
 assert.deepEqual(r.walls[0],through);
});

