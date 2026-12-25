import { test } from 'vitest';
import assert from 'node:assert/strict';
import {furnishedSample,clone} from '../src/domain/model.mjs';
import {detectRooms,containsPoint} from '../src/domain/interior.mjs';
import {walkWorld,walkClear} from '../src/domain/walkthrough.mjs';
import {photoProfile,photoSize,photoCamera,sampleOffset,safePhotoFilename,validCamera} from '../src/photo/photo-core.mjs';
test('photo limits bound pixels, shadow maps and accumulation by device',()=>{const low=photoProfile({coarse:true,memory:2,cores:4}),high=photoProfile();assert.equal(low.maxEdge,960);assert.ok(low.samples<high.samples);assert.deepEqual(photoSize(99999,'landscape',low),{width:960,height:540});assert.deepEqual(photoSize(2560,'portrait',high),{width:2048,height:2560});assert.deepEqual(photoSize(1600,'square',low),{width:960,height:960});});
test('all furnished example interiors have a safe camera pose without modifying project',()=>{const p=furnishedSample(),before=clone(p),l=p.levels[0],world=walkWorld(l);for(const r of detectRooms(l))for(let corner=0;corner<4;corner++){const c=photoCamera(l,r.id,corner);assert.ok(c,r.name);const pos={x:c.position[0]*1000+world.origin.x,y:c.position[2]*1000+world.origin.z};assert.ok(containsPoint(r.points,pos));assert.ok(walkClear(world,pos));}assert.deepEqual(p,before);});
test('progressive samples and filenames are bounded',()=>{for(let i=0;i<16;i++)assert.ok(Math.hypot(...sampleOffset(i,16))<=1);assert.equal(safePhotoFilename('house / test'),'house - test-photo.png');assert.ok(validCamera({position:[1,2,3],target:[0,0,0],fov:42}));assert.ok(!validCamera({position:[1,NaN,3],target:[0,0,0],fov:42}));});

