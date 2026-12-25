import { test } from 'vitest';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {geometryBudget,rayBudget} from '../src/photo/photo-ray-budget.mjs';
test('ray tracing quality and memory adapt to GPU/device profile',()=>{
 const d=rayBudget({name:'desktop'}),m=rayBudget({name:'mobile'}),e=rayBudget({name:'economy'});
 assert.ok(d.maxEdge>m.maxEdge&&m.maxEdge>e.maxEdge);assert.ok(d.samples.fine>d.samples.balanced&&d.samples.balanced>d.samples.draft);
 assert.ok(d.bounces>e.bounces);assert.ok(d.maxAtlasBytes>m.maxAtlasBytes&&m.maxAtlasBytes>e.maxAtlasBytes);
 const cap={size:4096,layers:256};for(const b of [d,m,e]){
 const n=geometryBudget({triangles:100000,textures:80},b,cap);assert.ok(n>=64&&80*n*n*4<=b.maxAtlasBytes);
 assert.equal(geometryBudget({triangles:b.maxTriangles+1,textures:1},b,cap),null);
 assert.equal(geometryBudget({triangles:100,textures:257},b,cap),null);
 assert.ok(geometryBudget({triangles:100,textures:0},b,cap));
 }
 assert.equal(geometryBudget({triangles:2000,textures:1},d,{size:64,layers:4}),null);
});
test('photo tracer is isolated from the editor and exports only traced output',()=>{
 const read=p=>readFileSync(new URL(p.endsWith('.html')?'../'+p:'../src/'+p,import.meta.url),'utf8');
 for(const path of ['index.html','app.mjs','view3d.mjs'])assert.doesNotMatch(read(path),/photo-ray\.mjs|photo-pathtracer\.js/);
 assert.match(read('photo/photo-ray.mts'),/new PathTracingRenderer/);
 assert.match(read('photo.mts'),/await import\('\.\/photo\/photo-ray\.mjs'\)/);
 assert.match(read('photo.mts'),/ray\.draw\(true\);\s*ctx\.drawImage/);
 assert.match(read('photo/photo-denoise.mts'),/normalW\*depthW\*colorW/);
});

