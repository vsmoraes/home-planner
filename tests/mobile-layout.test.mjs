import {test} from 'vitest';
import assert from 'node:assert/strict';
import {sheetLevel,nextSheetLevel} from '../src/ui/mobile-layout.mjs';
import {contactShadowPlan} from '../src/rendering/contact-shadows.mjs';
import {furnishedSample} from '../src/domain/model.mjs';
import {sceneGeometry} from '../src/domain/geometry3d.mjs';
test('drawer detents clamp and move exactly one level per swipe',()=>{
 assert.equal(sheetLevel('invalid'),'compact');assert.equal(nextSheetLevel('collapsed',-1),'collapsed');
 assert.equal(nextSheetLevel('collapsed',1),'compact');assert.equal(nextSheetLevel('compact',1),'expanded');
 assert.equal(nextSheetLevel('expanded',1),'expanded');assert.equal(nextSheetLevel('expanded',-1),'compact');
});
test('contact shadow geometry is bounded, non-mutating and ignores suspended decor',()=>{
 const level=furnishedSample().levels[0],before=JSON.stringify(level),{origin,bounds}=sceneGeometry(level);
 const shadow=contactShadowPlan(level,origin,bounds);
 assert.ok(shadow.width>=bounds.width&&shadow.height>=bounds.height);
 assert.ok(shadow.objects.some(o=>o.product==='sofa-3'));assert.ok(!shadow.objects.some(o=>o.product==='pendant'||o.product==='rug'));
 assert.equal(JSON.stringify(level),before);
});
test('contact shadow layer builds one reusable mesh without a WebGL renderer',async()=>{
 const THREE=await import('three');const {createContactShadows}=await import('../src/rendering/contact-shadows.mjs');
 const previous=globalThis.document;let canvases=0;
 const noop=()=>{};globalThis.document={createElement:()=>{canvases++;return {getContext:()=>({scale:noop,translate:noop,beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop,save:noop,restore:noop,rotate:noop,fillRect:noop,createRadialGradient:()=>({addColorStop:noop})})};}};
 try{
  const scene=new THREE.Scene(),level=furnishedSample().levels[0],{origin,bounds}=sceneGeometry(level),layer=createContactShadows(THREE,scene);
  layer.sync(level,origin,bounds);assert.equal(scene.children.length,1);const initial=scene.children[0];
  assert.ok(initial.material.transparent);assert.equal(initial.material.depthWrite,false);assert.equal(canvases,1);
  layer.sync(level,origin,bounds);assert.equal(scene.children[0],initial);assert.equal(canvases,1);
  level.furniture[0].x+=10;layer.sync(level,origin,bounds);assert.equal(scene.children.length,1);assert.notEqual(scene.children[0],initial);assert.equal(canvases,2);
  layer.dispose();assert.equal(scene.children.length,0);
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
test('mobile layout exposes one dock, a labeled menu and three drawer grips',async()=>{
 const {readFileSync}=await import('node:fs');const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),css=readFileSync(new URL('../src/style.css',import.meta.url),'utf8');
 assert.equal((html.match(/id="mobile-dock"/g)||[]).length,1);assert.equal((html.match(/class="sheet-grip"/g)||[]).length,3);
 assert.match(html,/id="mobile-menu"[^>]+aria-controls="mobile-menu-panel"/);
 assert.match(css,/\.object-panel\.catalog-open\{height:min\(35dvh,290px\)/);
 assert.match(css,/\.mobile-dock\{position:absolute;bottom:6px/);
});

