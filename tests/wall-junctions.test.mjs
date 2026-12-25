import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as M from '../src/domain/model.mjs';
import {wallFootprints,polygonArea,wallConflict,snapWallPoint,ownedWallRun,endCaps,wallPlacementError} from '../src/domain/wall-junctions.mjs';
import {sceneGeometry} from '../src/domain/geometry3d.mjs';
import {exposedBoxFaces} from '../src/rendering/surfaces.mjs';
const w=(ax,ay,bx,by,t=200)=>M.wall({x:ax,y:ay},{x:bx,y:by},t);
const sumArea=pieces=>pieces.reduce((s,p)=>s+polygonArea(p),0);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-4,a+' != '+b);
test('free ends are flush and collinear walls can meet but never duplicate or overlap',()=>{
 const a=w(0,0,3000,0),b=w(3000,0,5000,0);
 assert.deepEqual(endCaps(a,[a,b]),[0,0]);assert.equal(wallConflict(a,b),false);
 assert.equal(wallConflict(a,w(1000,0,4000,0)),true);
 assert.equal(wallConflict(a,w(3000,0,0,0)),true);
 assert.equal(wallConflict(a,w(0,100,3000,100)),true);
 assert.equal(wallConflict(a,w(0,200,3000,200)),false);
 const f=wallFootprints([a,b]);near(sumArea(f.get(a.id)),600000);near(sumArea(f.get(b.id)),400000);
});
test('L corner is filled once: joined footprint and visible 3D top have same union area',()=>{
 const a=w(0,0,3000,0),b=w(3000,0,3000,2000);const level={...M.blank().levels[0],walls:[a,b]};
 assert.equal(wallConflict(a,b),false);
 const f=wallFootprints(level.walls);near(sumArea(f.get(a.id))+sumArea(f.get(b.id)),1000000+40000-40000);
 const faces=exposedBoxFaces(sceneGeometry(level).geometry).flat().filter(x=>x.materialIndex===2);
 const top=faces.reduce((s,f)=>s+polygonArea(f.vertices.map(v=>({x:v.position[0],y:v.position[2]}))),0);
 near(top,[...f.values()].flat().reduce((s,p)=>s+polygonArea(p),0));
});
test('T junction owns through wall first and stops branch at wall face regardless of insertion order',()=>{
 const a=w(0,0,4000,0),b=w(2000,0,2000,2000);
 assert.equal(wallConflict(a,b),false);
 const f=wallFootprints([b,a]);near(sumArea(f.get(a.id)),800000);near(sumArea(f.get(b.id)),380000);
 near(ownedWallRun(b,f.get(b.id)),1900);
 assert.deepEqual(snapWallPoint([a],{x:2100,y:40},100),{x:2100,y:0});
 assert.deepEqual(snapWallPoint([a],{x:2100,y:40},100,null,{x:2000,y:0}),{x:2000,y:0});
 assert.deepEqual(snapWallPoint([a],{x:3970,y:30},100),{x:4000,y:0});
});
test('crossing or side-by-side overlap is rejected on placement and replacement',()=>{
 const a=w(0,0,4000,0),cross=w(2000,-1000,2000,1000),l={...M.blank().levels[0],walls:[a]};
 assert.equal(M.canPlaceWall(l,cross),false);
 const b=w(2000,0,2000,2000);assert.equal(M.canPlaceWall(l,b),true);l.walls.push(b);
 assert.equal(M.canReplaceWall(l,{...b,a:{x:2000,y:-1000}}),false);
 assert.equal(M.canPlaceWall(l,w(0,80,4000,80)),false);
});
test('junctions cannot obstruct existing openings and newly added openings avoid joined walls',()=>{
 const a=w(0,0,4000,0),b=w(2000,0,2000,2000),l={...M.blank().levels[0],walls:[a]};
 const o=M.createOpening(a,'door',2000,900);
 l.openings.push(o);assert.match(wallPlacementError(l,b),/junction cannot block/);
 l.openings=[];l.walls.push(b);assert.equal(M.canPlaceOpening(l,o),false);
 assert.ok(M.canPlaceOpening(l,M.createOpening(a,'window',800,700)));
 assert.ok(M.defaultCutout(l,a));
});
test('legacy saved plans remain readable and invalid overlaps are rendered only once',()=>{
 const p=M.blank(),a=w(0,0,3000,0),b=w(1000,0,4000,0);p.levels[0].walls=[a,b];
 assert.deepEqual(M.validateProject(p),p);
 const pieces=wallFootprints([a,b]);near([...pieces.values()].flat().reduce((s,x)=>s+polygonArea(x),0),800000);
 assert.ok(!M.canPlaceWall(p.levels[0],w(0,0,4000,0)));
});

