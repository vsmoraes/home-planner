import {test} from 'vitest';
import assert from 'node:assert/strict';
import {resizeObject,rotateObject,verticalObject,MIN_OBJECT_SIZE,MAX_OBJECT_SIZE} from '../src/rendering/object-transform.mjs';
import {getProduct,createFurniture,furniturePatch,footprint,collisions} from '../src/domain/furniture.mjs';
import {blank,validateProject} from '../src/domain/model.mjs';
const obj={...createFurniture(getProduct('bed-double'),1000,2000,'f'),rotation:0};
test('resize anchored local corner and 10 mm increments',()=>{
 const next={...obj,...resizeObject(obj,127,253,{a:1,b:1,step:10})};
 assert.equal(next.width,obj.width+130);assert.equal(next.depth,obj.depth+250);
 assert.deepEqual(footprint(next)[0],footprint(obj)[0]);
 assert.equal(next.height,obj.height);
});
test('resize uses rotated object axes, not world axes',()=>{
 const o={...obj,rotation:90},p=resizeObject(o,0,100,{a:1,step:10});
 assert.equal(p.width,o.width+100);assert.ok(Math.abs(p.x-o.x)<.001);assert.equal(p.y,o.y+50);
});
test('proportional resizing preserves volume proportions within rounding tolerance',()=>{
 const o={...obj,width:1000,depth:500,height:800};
 const p=resizeObject(o,500,0,{a:1,step:10,proportional:true});
 assert.equal(p.width,1500);assert.equal(p.depth,750);assert.equal(p.height,1200);
});
test('resize clamps rather than flipping object or allowing zero/oversized dimensions',()=>{
 assert.equal(resizeObject(obj,-1e6,0,{a:1}).width,MIN_OBJECT_SIZE);
 assert.equal(resizeObject(obj,1e6,0,{a:1}).width,MAX_OBJECT_SIZE);
});
test('rotation snaps near common 15-degree angles, bypass keeps one degree precision',()=>{
 const o={...obj,x:0,y:0};
 const point={x:Math.cos(14*Math.PI/180),y:Math.sin(14*Math.PI/180)};
 assert.equal(rotateObject(o,{x:1,y:0},point,true).rotation,15);
 assert.equal(rotateObject(o,{x:1,y:0},point,false).rotation,14);
 const near={x:Math.cos(86*Math.PI/180),y:Math.sin(86*Math.PI/180)};
 assert.equal(rotateObject(o,{x:1,y:0},near,true).rotation,90);
});
test('vertical handles clamp elevation and preserve floor mounted rule',()=>{
 assert.deepEqual(verticalObject(obj,-500,{kind:'elevation'}),{elevation:0});
 assert.equal(furniturePatch(obj,{elevation:50}),null);
 const mounted=createFurniture(getProduct('basin-wall'),0,0,'sink');
 assert.equal(furniturePatch(mounted,verticalObject(mounted,127,{kind:'elevation'})).elevation,mounted.elevation+130);
});
test('resized furniture validates in persisted projects and updates footprints and collision warnings',()=>{
 const p=blank();const l=p.levels[0];l.furniture=[obj,{...obj,id:'other',x:obj.x+obj.width+100}];
 const changed=furniturePatch(obj,resizeObject(obj,500,0,{a:1}));assert.ok(changed);
 l.furniture[0]=changed;assert.ok(collisions(l,changed).includes('furniture'));
 const restored=validateProject(JSON.parse(JSON.stringify(p)));assert.deepEqual(restored.levels[0].furniture[0],changed);
});

