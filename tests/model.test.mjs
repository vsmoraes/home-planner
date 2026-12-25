import {test} from 'vitest';
import assert from 'node:assert/strict';
import * as M from '../src/domain/model.mjs';
test('exact canonical unit conversion',()=>{assert.equal(M.fromDisplay(1,'imperial'),304.8);assert.equal(M.toDisplay(1000,'metric'),1);assert.ok(Math.abs(M.fromDisplay(M.toDisplay(914.4,'imperial'),'imperial')-914.4)<1e-9)});
test('wall projection and rotated point',()=>{const w=M.wall({x:0,y:0},{x:3000,y:4000});assert.equal(M.length(w),5000);const p=M.projectPoint(w,{x:1500,y:2000});assert.ok(Math.abs(p.t-2500)<1e-6);assert.ok(p.distance<1e-6)});
test('opening fit, collision, wall removal',()=>{const p=M.blank(),l=p.levels[0],w=M.wall({x:0,y:0},{x:3000,y:0});l.walls.push(w);const d=M.createOpening(w,'door',1000,900);l.openings.push(d);assert.ok(M.validOpening(l,d));assert.equal(M.validOpening(l,M.createOpening(w,'window',1300,1200)),false);assert.equal(M.canReplaceWall(l,{...w,b:{x:1200,y:0}}),false);M.removeElement(l,w.id);assert.equal(l.openings.length,0)});
test('project schema validates sample and rejects corrupt data',()=>{const p=M.sample();assert.deepEqual(M.validateProject(p),p);p.levels[0].openings[0].width=100000;assert.throws(()=>M.validateProject(p))});
test('grid snapping and area conversion stay unit-independent',()=>{assert.deepEqual(M.snapPoint({x:123,y:376},250),{x:0,y:500});assert.equal(M.formatArea(1000000,'metric'),'1.0 m²')});
test('openings must fit in wall height',()=>{const p=M.blank(),l=p.levels[0],w=M.wall({x:0,y:0},{x:3000,y:0},150,2400);l.walls.push(w);const d=M.createOpening(w,'window',1500,1000);l.openings.push(d);assert.ok(M.validOpening(l,d));assert.equal(M.validOpening(l,{...d,sill:1600}),false);assert.equal(M.canReplaceWall(l,{...w,height:1800}),false)});

