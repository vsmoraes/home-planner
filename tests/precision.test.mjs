import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as M from '../src/domain/model.mjs';
import {moveWall,moveRect,moveOpening,wallConnections,moveStep,precisionDelta} from '../src/domain/precision.mjs';
import {dimensionRange} from '../src/ui/dimensions.mjs';
const p=(x,y)=>({x,y});
const level=()=>M.blank().levels[0];
test('drag steps are exactly one hundredth of the active unit independent of magnets',()=>{
 assert.deepEqual(precisionDelta(p(26,-14),moveStep('metric')),p(30,-10));
 assert.deepEqual(precisionDelta(p(5,9),moveStep('imperial')),p(6.096,9.144));
 assert.equal(M.inputValue(1234,'metric'),1.23);
 assert.equal(M.inputValue(1000,'imperial'),3.28);
});
test('wall magnets join either endpoint exactly, shift bypass preserves step and wall length',()=>{
 const l=level(),w=M.wall(p(0,0),p(1000,0)),target=M.wall(p(1073,0),p(1073,1000));l.walls.push(w,target);
 const a=moveWall(l,w,p(30,0)),b=moveWall(l,w,p(30,0),{magnet:false});
 assert.deepEqual(a.b,target.a);assert.deepEqual(a.a,p(73,0));
 assert.deepEqual(b.b,p(1030,0));assert.equal(M.length(a),M.length(w));
});
test('wall length anchors connected B and preserves opening world position',()=>{
 const l=level(),w=M.wall(p(0,0),p(4000,0)),v=M.wall(p(4000,0),p(4000,2000));l.walls.push(w,v);
 const o=M.createOpening(w,'window',2000,1000);l.openings.push(o);
 assert.equal(wallConnections(l,w).b,true);
 const r=M.resizedWall(l,w,'length',5000);
 assert.deepEqual(r.wall.a,p(-1000,0));assert.deepEqual(r.wall.b,w.b);
 assert.equal(r.openings[0].offset,3000);
 l.walls.push(M.wall(p(0,0),p(0,1000)));
 assert.equal(M.resizedWall(l,w,'length',5000),null);
 assert.deepEqual(dimensionRange('length',4000,l,w).min,4000);
 assert.deepEqual(dimensionRange('length',4000,l,w).max,4000);
});
test('through wall shrink must not detach a T junction',()=>{
 const l=level(),w=M.wall(p(0,0),p(5000,0)),v=M.wall(p(3000,0),p(3000,2000));l.walls.push(w,v);
 assert.equal(M.resizedWall(l,w,'length',2500),null);
 assert.ok(M.resizedWall(l,w,'length',4000));
});
test('rectangular objects magnetically touch another object, but not with magnets disabled',()=>{
 const l=level(),a=M.column(p(0,0),400,400),b=M.column(p(1000,0),400,400);l.columns.push(a,b);
 assert.deepEqual(moveRect(l,a,560,0),p(600,0));
 assert.deepEqual(moveRect(l,a,560,0,{magnet:false}),p(560,0));
});
test('column resize preserves contacted edge and locks between two neighbours',()=>{
 const l=level(),c=M.column(p(0,0),400,400),a=M.column(p(-400,0),400,400);l.columns.push(a,c);
 const r=M.resizedColumn(c,{width:600},l);assert.equal(r.x,100);assert.equal(r.width,600);
 l.columns.push(M.column(p(400,0),400,400));
 assert.equal(M.resizedColumn(c,{width:300},l),null);
});
test('opening width preserves contacted side, height preserves ceiling if only top attached',()=>{
 const l=level(),w=M.wall(p(0,0),p(4000,0));l.walls.push(w);
 const o={...M.createOpening(w,'window',500,1000),sill:1700,height:1000};l.openings.push(o);
 assert.equal(M.resizedOpening(l,o.id,{width:1200}).offset,600);
 assert.equal(M.resizedOpening(l,o.id,{height:1200}).sill,1500);
 assert.equal(moveOpening(l,o,542),500);assert.equal(moveOpening(l,o,542,{magnet:false}),540);
 l.openings.push(M.createOpening(w,'window',1500,1000));
 assert.equal(M.resizedOpening(l,o.id,{width:800}),null);
});
test('furniture magnets favor an actual wall face over a closer neighboring object',()=>{
 const l=level();l.walls.push(M.wall(p(0,0),p(6000,0),200));
 const o={id:'f',kind:'furniture',x:2000,y:1000,width:600,depth:600,height:900,elevation:0,rotation:0};
 const other={...o,id:'other',x:2620,y:450};l.furniture=[o,other];
 const result=moveRect(l,o,2000,450);
 assert.equal(result.y,400); // exact inner wall face + half depth
 assert.equal(result.x,2020); // perpendicular contact may also snap
 assert.deepEqual(moveRect(l,o,2000,450,{magnet:false}),p(2000,450));
});

