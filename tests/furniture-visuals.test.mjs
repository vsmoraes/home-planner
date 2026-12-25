import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as T from 'three';
import {CATALOG,createFurniture,getProduct,furnitureParts,searchCatalog} from '../src/domain/furniture.mjs';
import {visualParts,furnitureFinish} from '../src/rendering/furniture-visuals.mjs';
import {createFurnitureGeometries,mergePartGeometries} from '../src/rendering/furniture-geometry.mjs';
import {furnitureLayer} from '../src/rendering/furniture-view.mjs';
import {furnishedSample,validateProject} from '../src/domain/model.mjs';
const eps=1e-5;
test('every refined product is finite, uses existing primitives and stays inside its saved footprint',()=>{
 const geos=createFurnitureGeometries(T);
 for(const p of CATALOG){
  const parts=visualParts(p);assert.ok(parts.length>0,p.id);
  for(const a of parts){
   assert.ok(geos[a.type],p.id);assert.ok([a.x,a.y,a.z,a.w,a.h,a.d].every(Number.isFinite),p.id);
   assert.ok(a.x-a.w/2>=-.5-eps&&a.x+a.w/2<=.5+eps,p.id);assert.ok(a.z-a.d/2>=-.5-eps&&a.z+a.d/2<=.5+eps,p.id);assert.ok(a.y-a.h/2>=-eps&&a.y+a.h/2<=1+eps,p.id);
   assert.match(furnitureFinish(p,a.role).color,/^#[0-9a-f]{6}$/i,p.id);
  }
  const merged=mergePartGeometries(T,geos,parts);
  assert.ok(merged.size<=parts.length,p.id);
  for(const g of merged.values()){assert.ok(g.attributes.position.array.every(Number.isFinite),p.id);assert.ok(g.attributes.normal.array.every(Number.isFinite),p.id);assert.ok(g.attributes.uv.array.every(Number.isFinite),p.id);assert.ok(g.boundingBox.min.x>=-.5-eps&&g.boundingBox.max.x<=.5+eps,p.id);g.dispose();}
 }
 Object.values(geos).forEach(g=>g.dispose());
});
test('refinement provides product-specific details while retaining the rear wall contact',()=>{
 const a=visualParts(getProduct('sofa-3')),b=visualParts(getProduct('sofa-2'));
 assert.ok(a.length>b.length);assert.ok(a.some(p=>p.role==='seam'));assert.ok(visualParts(getProduct('bed-double')).some(p=>p.role==='linen'));
 for(const id of ['sofa-3','bed-double','wardrobe','fridge','washer','dishwasher','range','mirror','shower-system','toilet','bidet','vanity-double']){
  assert.ok(Math.abs(Math.min(...visualParts(getProduct(id)).map(p=>p.z-p.d/2))+.5)<eps,id);
 }
});
test('furnished 100 m² home uses fewer furniture draw calls than original parts; selection and sharing remain exact',()=>{
 const project=furnishedSample(),snapshot=JSON.stringify(project),items=project.levels[0].furniture;
 const previous=items.reduce((sum,o)=>sum+furnitureParts(getProduct(o.product).shape).length,0);
 const scene=new T.Scene(),layer=furnitureLayer(T,scene);layer.sync(items,{x:0,z:0});
 const meshes=layer.pickables();assert.ok(meshes.length<previous*.8,`${meshes.length} vs ${previous}`);
 for(const o of items)assert.ok(meshes.some(m=>m.userData.id===o.id));
 assert.equal(JSON.stringify(project),snapshot);assert.deepEqual(validateProject(JSON.parse(snapshot)),project);layer.dispose();
});
test('duplicate objects reuse role geometry but have separate color and selection; disposing one preserves the other',()=>{
 const p=getProduct('sofa-3'),a=createFurniture(p,0,0,'a'),b={...createFurniture(p,2000,0,'b'),color:'#ffddbb'},layer=furnitureLayer(T,new T.Scene());
 layer.sync([a,b],{x:0,z:0});const ma=layer.pickables().filter(m=>m.userData.id==='a'),mb=layer.pickables().filter(m=>m.userData.id==='b');
 assert.equal(ma.length,mb.length);assert.equal(ma[0].geometry,mb[0].geometry);assert.notEqual(ma[0].material,mb[0].material);
 layer.highlight('b');assert.equal(ma[0].material.emissive.getHex(),0);assert.notEqual(mb[0].material.emissive.getHex(),0);
 layer.sync([b],{x:0,z:0});assert.equal(layer.pickables()[0],mb[0]);layer.dispose();
});
test('catalog synonyms and additions remain compatible with existing selection and mounting',()=>{
 assert.ok(searchCatalog('couch','Living room').length>=3);assert.ok(searchCatalog('heater').some(p=>p.id==='radiator'));
 for(const id of ['laptop','radiator','towel-rack','ceiling-light','shower-screen'])assert.notEqual(getProduct(id).mount,'floor');
});
test('interactive viewer retains one renderer; photo context release only on explicit navigation',async()=>{
 const {readFile}=await import('node:fs/promises');const view=await readFile(new URL('../src/view3d.mts',import.meta.url),'utf8');
 assert.equal((view.match(/new THREE\.WebGLRenderer/g)||[]).length,1);assert.doesNotMatch(view,/path-trac|compatibility3d|createRenderSession/);assert.equal((view.match(/forceContextLoss/g)||[]).length,1);assert.match(view.replace(/\s+/g,''),/functionreleaseForPhoto\(\)\{dispose\(\);renderer.forceContextLoss\(\);\}/);
});

