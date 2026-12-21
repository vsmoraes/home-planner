import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createCompatibilityRenderer,editorGraphics} from '../dist/compatibility3d.mjs';
test('mobile graphics budget remains bounded at high pixel ratios and in landscape',()=>{
 for(const [width,height] of [[430,932],[932,430],[1400,1000]]){
  const p=editorGraphics({mobile:true,ratio:3,width,height});assert.equal(p.antialias,false);assert.equal(p.powerPreference,'low-power');assert.ok(p.ratio<=1);assert.ok(width*height*p.ratio**2<=750001);
 }
});
test('CPU compatibility draws visible geometry with no WebGL context, including orbit and hiding',()=>{
 let fills=0,lines=0;
 const ctx={fillRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){fills++;},stroke(){lines++;}};
 const canvas={width:0,height:0,getContext(type){assert.equal(type,'2d');return ctx;}};
 const r=createCompatibilityRenderer(T,canvas),scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.05,100);
 const box=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:'#ab7842'}));scene.add(box);
 camera.position.set(3,3,3);camera.lookAt(0,0,0);r.setSize(400,400);
 assert.ok(r.render(scene,camera)>0);assert.ok(fills>0&&lines>0);
 const old=fills;camera.position.set(-3,4,2);camera.lookAt(0,0,0);assert.ok(r.render(scene,camera)>0);assert.ok(fills>old);
 box.visible=false;assert.equal(r.render(scene,camera),0);r.dispose();
});
