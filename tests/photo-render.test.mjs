import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {capabilityReport,renderPolicy} from '../dist/render-capabilities.mjs';
import {RENDER_QUALITIES} from '../dist/render-plan.mjs';
import {photoView,savedCamera,normalizeCameras} from '../dist/photo-camera.mjs';
import {blank,validateProject} from '../dist/model.mjs';
import {flattenScene,TRI_STRIDE} from '../dist/path-scene.mjs';
import {detailParts,pbrFinish} from '../dist/render-details.mjs';
function gl({webgl2=true,float=true,max=4096}={}){return {MAX_TEXTURE_SIZE:1,MAX_RENDERBUFFER_SIZE:2,getParameter:()=>max,getExtension:()=>float?{}:null,...(webgl2?{texStorage2D(){}}:{})};}
test('local rendering detects real capabilities and bounds memory and output',()=>{
 let c=capabilityReport(gl(),{mobile:true,memory:4});assert.equal(c.photo,true);
 let p=renderPolicy(c,'auto',RENDER_QUALITIES.ultra,128);assert.equal(p.mode,'enhanced');
 p=renderPolicy(c,'photo',RENDER_QUALITIES.ultra,128);assert.equal(p.mode,'enhanced');assert.equal(p.width,1920);assert.equal(p.height,1080);assert.equal(p.traceHeight,p.height);assert.equal(p.traceWidth,p.width);assert.match(p.reason,/temporarily paused/);
 c=capabilityReport(gl({float:false,max:2048}));p=renderPolicy(c,'photo',RENDER_QUALITIES.ultra);assert.equal(p.mode,'enhanced');assert.ok(p.reason);assert.equal(p.width,2048);
 assert.equal(renderPolicy(capabilityReport(null),'auto',RENDER_QUALITIES.high).mode,'unavailable');
 assert.equal(renderPolicy(capabilityReport(gl()),'auto',RENDER_QUALITIES.high).mode,'enhanced');
});
test('photography adjusts canonical camera without altering original and saves into project JSON',()=>{
 const original={position:[1000,1600,2000],target:[2000,1100,2000],fov:42,cutaway:false},view=photoView(original,{fov:70,eyeOffset:100,yaw:90});
 assert.deepEqual(view.position,[1000,1700,2000]);assert.ok(Math.abs(view.target[0]-1000)<.0001);assert.equal(view.target[2],3000);assert.equal(view.fov,70);assert.equal(original.position[1],1600);
 const c=savedCamera(view,'Living room','view1'),p=blank();p.renderCameras=[c,{...c,name:'Duplicate'},null];assert.deepEqual(validateProject(p).renderCameras,[c]);assert.deepEqual(normalizeCameras(undefined),[]);assert.equal(validateProject(blank()).renderCameras,undefined);
});
test('path scene flattens transforms, normals, groups and excludes hidden or raster-only meshes; BVH covers all triangles',()=>{
 const s=new T.Scene(),g=new T.BoxGeometry(1,1,1),m=new T.MeshStandardMaterial(),mesh=new T.Mesh(g,m);mesh.position.set(3,2,1);s.add(mesh);
 const hidden=new T.Mesh(g,m);hidden.visible=false;s.add(hidden);const contact=new T.Mesh(g,m);contact.userData.rasterOnly=true;s.add(contact);
 const {count,nodes,triangles,materials}=flattenScene(T,s);assert.equal(count,12);assert.equal(materials.length,1);assert.equal(triangles.length,count*TRI_STRIDE);
 assert.deepEqual(Array.from(nodes.slice(0,3)),[2.5,1.5,.5]);assert.deepEqual(Array.from(nodes.slice(4,7)),[3.5,2.5,1.5]);
 const leafs=[];for(let i=0;i<nodes.length;i+=8)if(nodes[i+3]<0)for(let k=0;k<nodes[i+7];k++)leafs.push(-nodes[i+3]-1+k);assert.deepEqual(leafs.sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i));
 assert.throws(()=>flattenScene(T,s,{limit:5}),/geometry budget/);g.dispose();m.dispose();
});
test('original export refinements remain inside the real furniture envelope',()=>{
 for(const shape of ['sofa','armchair','sectional','bed','bunk','cabinet','fridge','oven','washer','table','desk','chair','lamp','pendant','plant','bath'])for(const o of detailParts(shape)){
  assert.ok(o.w>0&&o.h>0&&o.d>0);assert.ok(Math.abs(o.x)+o.w/2<=.500001);assert.ok(Math.abs(o.z)+o.d/2<=.500001);assert.ok(o.y-o.h/2>=-1e-6&&o.y+o.h/2<=1.000001);
 }
 assert.ok(pbrFinish('metal').metalness>.8);assert.ok(pbrFinish('carpet').roughness>.8);assert.ok(pbrFinish('ceramic').roughness<.4);
});
