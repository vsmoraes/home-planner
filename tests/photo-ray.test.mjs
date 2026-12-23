import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {geometryBudget,rayBudget} from '../dist/photo-ray-budget.mjs';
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
 const read=p=>readFileSync(new URL('../dist/'+p,import.meta.url),'utf8');
 for(const path of ['index.html','app.mjs','view3d.mjs'])assert.doesNotMatch(read(path),/photo-ray\.mjs|photo-pathtracer\.js/);
 assert.match(read('photo-ray.mjs'),/new PathTracingRenderer/);
 assert.match(read('photo.mjs'),/await import\('\.\/photo-ray\.mjs'\)/);
 assert.match(read('photo.mjs'),/ray\.draw\(true\);ctx\.drawImage/);
 assert.match(read('photo-denoise.mjs'),/normalW\*depthW\*colorW/);
});
import * as T from 'three';
import {PathTracingSceneGenerator} from 'three-gpu-pathtracer';
import {splitTraceMesh,verifyTraceGeometry} from '../dist/photo-geometry.mjs';
test('every traced face retains its exact material and transform, even after multi-material boxes',()=>{
 const colors=[0xff0000,0x00ff00,0x0000ff,0xffff00,0xff00ff,0x00ffff];
 const mats=colors.map(color=>new T.MeshStandardMaterial({color}));
 const box=new T.Mesh(new T.BoxGeometry(2,2,2),mats);
 box.position.set(1,1,1);box.rotation.y=.4;box.scale.set(1.3,.5,1.6);box.updateMatrixWorld(true);
 const next=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0x123456}));
 next.position.set(10,0,0);next.updateMatrixWorld(true);
 const original=new T.Scene();original.add(box,next);original.updateMatrixWorld(true);
 const traced=new T.Scene(),parts=splitTraceMesh(T,box),second=splitTraceMesh(T,next);
 assert.equal(parts.meshes.length,6);assert.equal(parts.meshes.reduce((n,m)=>n+m.geometry.index.count,0),box.geometry.index.count);
 traced.add(...parts.meshes,...second.meshes);traced.updateMatrixWorld(true);
 const generated=new PathTracingSceneGenerator(traced).generate();const {bvh,geometry,materials}=generated;
 const camera=new T.PerspectiveCamera(45,1,.1,100);camera.position.set(1,1,7);camera.lookAt(box.position);camera.updateMatrixWorld(true);assert.ok(verifyTraceGeometry(T,traced,camera,generated)>0);
 const correct=generated.materials;generated.materials=correct.map(()=>next.material);assert.throws(()=>verifyTraceGeometry(T,traced,camera,generated),/validation failed/);generated.materials=correct;
 for(const [x,y,z] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
   const direction=new T.Vector3(x,y,z).applyQuaternion(box.quaternion);
   const origin=box.position.clone().addScaledVector(direction,5);
   const ray=new T.Ray(origin,direction.clone().negate());
   const expected=new T.Raycaster(ray.origin,ray.direction).intersectObjects(original.children)[0];
   const actual=bvh.raycastFirst(ray,T.DoubleSide);assert.ok(actual);
   assert.ok(actual.point.distanceTo(expected.point)<.00001);
   assert.equal(materials[geometry.attributes.materialIndex.getX(actual.face.a)],mats[expected.face.materialIndex]);
 }
 const ray=new T.Ray(new T.Vector3(10,0,5),new T.Vector3(0,0,-1));
 const hit=bvh.raycastFirst(ray,T.DoubleSide);
 assert.equal(materials[geometry.attributes.materialIndex.getX(hit.face.a)],next.material);
 parts.created.forEach(g=>g.dispose());geometry.dispose();
});
