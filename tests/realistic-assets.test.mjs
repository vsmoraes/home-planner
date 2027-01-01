import { test } from 'vitest';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import * as T from 'three';
import {assetFor,assetPreview,qualityProfile,normalizeAsset,createAssetLibrary} from '../src/rendering/realistic-assets.mjs';
import {REALISTIC_ASSETS} from '../src/rendering/asset-manifest.mjs';
import {getProduct,createFurniture} from '../src/domain/furniture.mjs';
test('all mapped catalog IDs and local GLB files are valid and self-contained',async()=>{
 assert.ok(Object.keys(REALISTIC_ASSETS.models).length>=15);
 for(const [id,spec] of Object.entries(REALISTIC_ASSETS.models)){
  assert.equal(getProduct(id).id,id);if(spec.preview)assert.ok(assetPreview(id));
  const b=await readFile(new URL('../public/assets/'+spec.file,import.meta.url));
  assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);
  const doc=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));assert.ok(doc.meshes.length);assert.ok(doc.buffers.every(x=>!x.uri));assert.ok((doc.images||[]).every(x=>!x.uri));assert.ok(b.length<=2_000_000);
  if(spec.preview)assert.ok((await stat(new URL('../public/assets/'+spec.preview,import.meta.url))).size>0);
 }
 for(const spec of Object.values(REALISTIC_ASSETS.materials))for(const role of ['albedo','normal','roughness'])assert.ok((await stat(new URL('../public/assets/'+spec[role],import.meta.url))).size>100);
 assert.ok((await stat(new URL('../public/assets/'+REALISTIC_ASSETS.environment,import.meta.url))).size>1000);
});
test('asset dimensions and contact remain exact after normalization and rotation',()=>{
 const mesh=new T.Mesh(new T.BoxGeometry(2,4,6),new T.MeshStandardMaterial());mesh.position.set(6,5,-2);const group=new T.Group();group.add(mesh);
 const normalized=normalizeAsset(T,group,90),b=new T.Box3().setFromObject(normalized);
 assert.ok(b.min.distanceTo(new T.Vector3(-.5,0,-.5))<1e-6);assert.ok(b.max.distanceTo(new T.Vector3(.5,1,.5))<1e-6);
});
test('mobile profiles bound resolution, shadows and concurrency',()=>{
 const desktop=qualityProfile({dpr:3}),mobile=qualityProfile({coarse:true,dpr:3}),low=qualityProfile({coarse:true,memory:2,cores:4,dpr:3});
 assert.ok(desktop.textureSize>mobile.textureSize);assert.ok(mobile.pixelRatio<desktop.pixelRatio);assert.equal(low.shadows,false);assert.equal(low.physical,false);assert.equal(low.pixelRatio,1);
});
test('library shares originals, preserves object IDs and isolates colors, and failed downloads are safe',async()=>{
 let count=0;const lib=createAssetLibrary(T,{load:async()=>{count++;const g=new T.Group();g.add(new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial()));return g;}});
 const product=getProduct('sofa-3'),a=createFurniture(product,0,0,'a'),b={...a,id:'b',color:'#ff0000'};
 await Promise.all([lib.request(product),lib.request(product)]);assert.equal(count,1);
 const x=lib.instance(product,a),y=lib.instance(product,b);assert.equal(x.meshes[0].geometry,y.meshes[0].geometry);assert.notEqual(x.materials[0],y.materials[0]);assert.equal(x.meshes[0].userData.id,'a');assert.equal(y.meshes[0].userData.id,'b');lib.dispose();
 const broken=createAssetLibrary(T,{load:async()=>{throw Error('offline');}});assert.equal(await broken.request(product),null);assert.equal(broken.peek(product),null);broken.dispose();assert.equal(assetFor('unknown'),null);
});


test('explicit quality levels provide bounded progressive budgets',()=>{
 const performance=qualityProfile({preference:'performance',dpr:3}),balanced=qualityProfile({preference:'balanced',dpr:3}),ultra=qualityProfile({preference:'ultra',dpr:3});
 assert.equal(performance.shadows,false);assert.ok(balanced.textureSize>performance.textureSize);assert.ok(ultra.textureSize>balanced.textureSize);assert.ok(ultra.shadowSize>balanced.shadowSize);assert.ok(ultra.pixelRatio<=2);
});
test('without a graphics card the light profile is used unless another is chosen',()=>{
 const auto=qualityProfile({software:true}),chosen=qualityProfile({software:true,preference:'balanced'});
 assert.equal(auto.name,'economy');assert.equal(auto.shadows,false);assert.equal(chosen.name,'balanced');assert.equal(chosen.physical,true);
});
