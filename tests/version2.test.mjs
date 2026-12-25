import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as M from '../src/domain/model.mjs';
import {getProduct,createFurniture,collisions} from '../src/domain/furniture.mjs';
import {walkWorld,walkSpawn,walkClear,walkMove,walkDelta} from '../src/domain/walkthrough.mjs';
import {moduleProducts,adjacentModule,modularSnap,extendModule,countertopForRun} from '../src/domain/modular.mjs';
import {createVariation,relatedVariations} from '../src/domain/variations.mjs';
import {exposedBoxFaces} from '../src/rendering/surfaces.mjs';
import {skirtingFaces} from '../src/rendering/render-detail.mjs';
const product=(id,x=0,y=0,key='a')=>createFurniture(getProduct(id),x,y,key);
const room=()=>{const p=M.blank(),l=p.levels[0],point=(x,y)=>({x,y});l.walls=[M.wall(point(0,0),point(6000,0)),M.wall(point(6000,0),point(6000,4000)),M.wall(point(6000,4000),point(0,4000)),M.wall(point(0,4000),point(0,0)),M.wall(point(3000,0),point(3000,4000))];return l;};
test('walkthrough spawns clear and cannot tunnel through walls; passes a floor-level opening',()=>{
 const l=room(),p={x:2000,y:2000};let w=walkWorld(l);
 assert.ok(walkClear(w,p));assert.ok(walkSpawn(w,p));
 assert.ok(walkMove(w,p,2000,0).x<3000);
 l.openings.push({...M.createOpening(l.walls.at(-1),'cutout',2000,1000),sill:0,height:2200,shape:'rectangle'});w=walkWorld(l);
 assert.ok(walkMove(w,p,2000,0).x>3900);
 l.furniture.push(product('bed-double',4500,2000));w=walkWorld(l);assert.ok(walkMove(w,p,3000,0).x<4000);
 assert.ok(Math.hypot(...Object.values(walkDelta(0,1,1,.1)))<=145.00001);
});
test('walkthrough offers valid free space in the existing furnished example',()=>{
 const w=walkWorld(M.furnishedSample().levels[0]);assert.equal(w.rooms.length,8);
 for(const room of w.rooms){const p=walkSpawn({...w,rooms:[room]});assert.ok(p,room.name);assert.ok(walkClear(w,p));}
});
test('cabinet extension and modular magnets align rotated, different-width units precisely',()=>{
 const l=M.blank().levels[0],host={...product('cabinet-base',1000,1000,'host'),rotation:90};l.furniture=[host];
 const p=extendModule(l,host,'cabinet-base-400','right','next');
 assert.ok(p);assert.equal(p.rotation,90);assert.equal(p.y,1500);assert.ok(Math.abs(p.x-1000)<1e-8);
 assert.ok(!collisions(l,p).length);assert.ok(moduleProducts(host.product).some(p=>p.id==='cabinet-base-800'));
 const o={...product('cabinet-base-400',1010,1480,'movable'),rotation:90};
 assert.equal(modularSnap(l,o,{x:o.x,y:o.y}).patch.y,1500);
 assert.equal(modularSnap(l,o,{x:o.x,y:o.y},{magnet:false}),null);
 l.furniture.push(p);assert.equal(extendModule(l,host,'cabinet-base-400','right','blocked'),null);
 const slab=countertopForRun(l,[host,p],'counter');assert.ok(slab);assert.equal(slab.width,1000);assert.equal(slab.elevation,900);assert.equal(slab.rotation,90);
 assert.equal(countertopForRun(l,[host,{...p,y:p.y+10}],'broken'),null);
});
test('variation snapshots have distinct identities and immutable source geometry',()=>{
 const p=M.furnishedSample(),before=JSON.stringify(p),v=createVariation(p,'new-id','Warm kitchen');
 v.levels[0].furniture[0].color='#ff0000';assert.equal(JSON.stringify(p),before);assert.equal(v.variationOf,p.id);
 const v2=createVariation(v,'newer','Alternative');assert.equal(v2.variationOf,p.id);
 assert.deepEqual(M.validateProject(v),v);
 assert.equal(relatedVariations(v,[{id:p.id,project:p},{id:v.id,project:v},{id:'other',project:M.blank()}]).length,2);
});
test('skirting lies just above the floor on exposed wall faces, not across openings',()=>{
 const box={kind:'wall',x:0,y:1350,z:0,width:3000,height:2700,depth:150,rotation:0},faces=exposedBoxFaces([box])[0],trim=skirtingFaces(box,faces);
 assert.equal(trim.length,2);for(const f of trim)for(const v of f.vertices){assert.ok(v.position[1]+box.y<=72.0001);assert.ok(Math.abs(v.position[2])===78);}
 assert.equal(skirtingFaces({...box,y:2000,height:300},faces).length,0);
});

