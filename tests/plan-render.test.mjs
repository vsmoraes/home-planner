import { test } from 'vitest';
import assert from 'node:assert/strict';
import {planLayerKeys,geometryMemo,frameScheduler} from '../src/ui/plan-render.mjs';
import {furnishedSample} from '../src/domain/model.mjs';

const settings={scale:.06,appearance:'light',selected:null,unit:'metric',showDimensions:true,tool:'select',grid:250,snap:true};
test('80-object furnished plan retains layer keys during camera translation and furniture during zoom',()=>{
 const l=furnishedSample().levels[0],base=planLayerKeys(l,settings);
 assert.deepEqual(planLayerKeys(l,{...settings,x:120,y:300}),base);
 const zoom=planLayerKeys(l,{...settings,scale:.1});
 assert.equal(zoom.furniture,base.furniture);
 assert.notEqual(zoom.dimensions,base.dimensions);
 assert.notEqual(planLayerKeys(l,{...settings,unit:"imperial"}).labels,base.labels);
 const draw=planLayerKeys(l,{...settings,tool:'wall',draft:{x:1,y:2},hover:{x:3,y:4}});
 for(const k of ['architecture','furniture','labels','dimensions'])assert.equal(draw[k],base[k]);
 assert.notEqual(draw.preview,base.preview);
 l.walls[0].a.x+=50;
 const moved=planLayerKeys(l,settings);
 assert.equal(moved.furniture,base.furniture);assert.notEqual(moved.labels,base.labels); // room areas depend on walls
 assert.notEqual(moved.architecture,base.architecture);assert.notEqual(moved.dimensions,base.dimensions);
 l.furniture[0].x+=10;
 assert.notEqual(planLayerKeys(l,settings).furniture,moved.furniture);
});
test('geometry cache invalidates for in-place wall edits, but not camera updates',()=>{
 let calls=0;const get=geometryMemo(x=>{calls++;return x[0]*2;},JSON.stringify);
 const data=[2];assert.equal(get(data),4);assert.equal(get(data),4);assert.equal(calls,1);
 data[0]=3;assert.equal(get(data),6);assert.equal(calls,2);
});
test('many pointer events produce one frame, and commit flush cancels stale scheduled drawing',()=>{
 let calls=0,id=0;const jobs=new Map(),frames=frameScheduler(()=>calls++,cb=>{jobs.set(++id,cb);return id;},n=>jobs.delete(n));
 for(let i=0;i<100;i++)frames.schedule();
 assert.equal(jobs.size,1);const cb=jobs.get(1);jobs.delete(1);cb();assert.equal(calls,1);
 frames.schedule();frames.schedule();frames.flush();assert.equal(jobs.size,0);assert.equal(calls,2);
});

