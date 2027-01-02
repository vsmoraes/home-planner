import { test } from 'vitest';
import assert from 'node:assert/strict';
import {canDragSelection,planGesture,previewEndpoints} from '../src/ui/interactions.mjs';
import {readFileSync} from 'node:fs';

test('movement requires matching prior selection; unselected objects cannot move',()=>{
 const wall={id:'w',kind:'wall'},chair={id:'c',kind:'furniture'},win={id:'n',kind:'window'};
 assert.equal(planGesture({tool:'select',selected:null,hit:wall}),'tap');
 assert.equal(planGesture({tool:'select',selected:'other',hit:wall}),'tap');
 assert.equal(planGesture({tool:'select',selected:'w',hit:wall}),'element');
 assert.equal(planGesture({tool:'select',selected:'c',hit:chair}),'element');
 assert.equal(planGesture({tool:'select',selected:'w',hit:wall,pan:true}),'pan');
 assert.equal(planGesture({tool:'wall',selected:null,hit:wall}),'draw');
 assert.equal(planGesture({tool:'measure',selected:null,hit:null}),'draw');
 assert.equal(canDragSelection(null,chair),false);
 assert.equal(canDragSelection(chair,chair),true);
 assert.equal(canDragSelection(chair,win),false);
 assert.equal(canDragSelection({id:'c',kind:'wall'},chair),false);
});
test('wall preview and release share snapped endpoints, with optional previous tap and angle lock',()=>{
 const snap=(p,a,shift)=>({x:Math.round(p.x/250)*250,y:shift&&a?a.y:Math.round(p.y/250)*250});
 const a=previewEndpoints({start:{x:115,y:91},end:{x:990,y:520},snap});
 assert.deepEqual(a,{a:{x:0,y:0},b:{x:1000,y:500}});
 assert.deepEqual(previewEndpoints({start:{x:115,y:91},end:{x:990,y:520},snap}),a);
 assert.deepEqual(previewEndpoints({draft:{x:250,y:250},start:{x:500,y:600},end:{x:990,y:520},snap,shift:true}),{a:{x:250,y:250},b:{x:1000,y:250}});
});
test('new placement returns to Select and opens compact properties automatically',()=>{
 const app=readFileSync(new URL('../src/app.mts',import.meta.url),'utf8'),design=readFileSync(new URL('../src/design.mts',import.meta.url),'utf8'),viewer=readFileSync(new URL('../src/view3d.mts',import.meta.url),'utf8');
 assert.match(app.replace(/\s+/g,''),/functionplaced\(id:string\)\{tool='select';selected=id;draft=null;hover=null;svg.dataset.tool=tool;panel2D\(isCompactLayout\(\)\)/);
 for(const id of ['w','o','c','a','d'])assert.match(app,new RegExp('placed\\('+id+'\\.id\\)'));
 assert.match(app.replace(/\s+/g,''),/data-draw-preview/);assert.match(app.replace(/\s+/g,''),/pointercancel.*finishDrag\(e,true\)/);assert.match(app.replace(/\s+/g,''),/lostpointercapture/);
 assert.match(design,/function close\(\)\s*\{[\s\S]*?catalogOpen\s*=\s*false;\s*lastKey\s*=\s*''/);
 assert.match(design,/function select[\s\S]*?if\s*\(changed\s*&&\s*!keepPanel\)\s*close\(\)/);
 assert.match(design,/function showProperties\(\)/);
 assert.match(viewer.replace(/\s+/g,''),/kind\s*===\s*'furniture'\s*&&\s*selectionIds\(\).includes\(id\)/);
});

