import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as M from '../src/domain/model.mjs';
import {detectRooms} from '../src/domain/interior.mjs';
import {clearWallSpan,exactClearEndpoint,snapMeasurement} from '../src/domain/room-measurements.mjs';
import {dimensionRange} from '../src/ui/dimensions.mjs';
const p=(x,y)=>({x,y});
const w=(ax,ay,bx,by,t=150)=>M.wall(p(ax,ay),p(bx,by),t);
function rectangle(width,height,t=150){const l=M.blank().levels[0];l.walls=[w(0,0,width,0,t),w(width,0,width,height,t),w(width,height,0,height,t),w(0,height,0,0,t)];return l;}
const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' != '+b);
test('a 5m clear span split by a 150mm partition has two 2.425m rooms, not two 2.5m rooms',()=>{
 const l=rectangle(5150,3150);
 const original=detectRooms(l)[0];near(original.area,5000*3000);
 l.walls.push(w(2575,0,2575,3150));
 const rooms=detectRooms(l);assert.equal(rooms.length,2);
 for(const room of rooms){near(room.area,2425*3000);assert.ok(room.segments.some(s=>Math.abs(s.length-2425)<.001));}
 near(rooms.reduce((s,r)=>s+r.area,0),5000*3000-150*3000);
});
test('two 2.5m clear rooms require 5.15m internal width plus exterior thickness',()=>{
 const l=rectangle(5300,3150);l.walls.push(w(2650,0,2650,3150));
 for(const r of detectRooms(l)){near(r.area,2500*3000);assert.ok(r.segments.some(s=>Math.abs(s.length-2500)<.001));}
 near(clearWallSpan(l.walls[0],l.walls).length,5150);
 near(dimensionRange('clearLength',5150,l,l.walls[0]).min,5150);
 near(dimensionRange('clearLength',5150,l,l.walls[0]).max,5150);
});
test('unequal thickness exterior and divider walls are measured by their own inside faces',()=>{
 const l=rectangle(5500,3400,200);l.walls[3].thickness=400;l.walls.push(w(2800,0,2800,3400,100));
 const rooms=detectRooms(l);assert.equal(rooms.length,2);
 for(const r of rooms){near(r.area,2550*3200);assert.ok(r.segments.some(s=>Math.abs(s.length-2550)<.001));}
});
test('exact clear drawing accounts for attached wall and detects second junction',()=>{
 const walls=[w(0,-1000,0,1000,200),w(2700,-1000,2700,1000,200)];
 assert.deepEqual(exactClearEndpoint(walls,p(0,0),0,2500,150),p(2700,0));
 assert.deepEqual(exactClearEndpoint(walls.slice(0,1),p(0,0),0,2500,150),p(2600,0));
});
test('tape snaps to inside face rather than centreline',()=>{
 const l=rectangle(5150,3150),r=detectRooms(l)[0];
 assert.deepEqual(snapMeasurement(p(2500,90),r.segments,100,p(2500,0)),p(2500,75));
 assert.deepEqual(snapMeasurement(p(2500,3080),r.segments,100,p(2500,3150)),p(2500,3075));
});
test('T junction on only one side does not subtract from the other room; IDs remain stable',()=>{
 const l=rectangle(5150,6150);l.walls.push(w(0,3075,5150,3075),w(2575,0,2575,3075));
 const rooms=detectRooms(l);assert.equal(rooms.length,3);
 const full=rooms.find(r=>r.segments.some(s=>Math.abs(s.length-5000)<.001));assert.ok(full);
 assert.ok(full.segments.some(s=>Math.abs(s.length-5000)<.001));
 const ids=rooms.map(r=>r.id);l.walls[0].thickness=200;
 assert.deepEqual(detectRooms(l).map(r=>r.id),ids);
});
test('a partial partition does not split a room but subtracts its physical footprint from usable area',()=>{
 const l=rectangle(5150,3150);l.walls.push(w(2500,0,2500,1500));
 const rooms=detectRooms(l);assert.equal(rooms.length,1);near(rooms[0].area,5000*3000-1425*150);
});
test('angled room boundaries use the intersection of offset wall faces',()=>{
 const l=M.blank().levels[0];
 l.walls=[w(0,0,4000,0,200),w(4000,0,2000,2000,200),w(2000,2000,0,0,200)];
 const r=detectRooms(l)[0];assert.ok(r);
 const inset=100*(1+Math.SQRT2);
 near(r.area,(2000-inset)**2);
});

