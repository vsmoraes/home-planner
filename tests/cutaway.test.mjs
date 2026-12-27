import {test} from 'vitest';
import assert from 'node:assert/strict';
import {cutawayWalls,hiddenWalls} from '../src/rendering/cutaway.mjs';
import {detectRooms} from '../src/domain/interior.mjs';
import {planGesture} from '../src/ui/interactions.mjs';
import {readFileSync} from 'node:fs';
const w=(id,ax,az,bx,bz)=>({id,a:{x:ax,y:az},b:{x:bx,y:bz}});
const walls=[w('north',0,0,4000,0),w('east',4000,0,4000,4000),w('south',4000,4000,0,4000),w('west',0,4000,0,0)];
const data=cutawayWalls(walls,detectRooms({walls,labels:[]}),{x:2000,z:2000});
test('angled camera hides only near exterior walls, irrespective of clockwise orientation',()=>{
 assert.deepEqual([...hiddenWalls(data,{x:1,y:1,z:1})].sort(),['east','south']);
 assert.deepEqual([...hiddenWalls(data,{x:-1,y:1,z:-1})].sort(),['north','west']);
 const reversed=walls.map(w=>({...w,a:w.b,b:w.a}));
 assert.deepEqual([...hiddenWalls(cutawayWalls(reversed,detectRooms({walls:reversed}),{x:2000,z:2000}),{x:1,y:1,z:1})].sort(),['east','south']);
});
test('top view, manual all walls, and selected host stay visible',()=>{
 assert.equal(hiddenWalls(data,{x:0,y:10,z:.1}).size,0);
 assert.equal(hiddenWalls(data,{x:1,y:1,z:1},{enabled:false}).size,0);
 assert.deepEqual([...hiddenWalls(data,{x:1,y:1,z:1},{keep:'east'})],['south']);
});
test('open and foreground interior walls hide without modifying plan',()=>{
 const open=[w('front',0,4000,4000,4000),w('back',0,0,4000,0)];
 const original=JSON.stringify(open);
 assert.deepEqual([...hiddenWalls(cutawayWalls(open,[],{x:2000,z:2000}),{x:0,y:1,z:1})],['front']);
 assert.equal(JSON.stringify(open),original);
});
test('Shift+drag bypasses magnets over selected wall and pans empty space; wall drawing retains angle locking',()=>{
 assert.equal(planGesture({tool:'select',selected:'w',hit:{id:'w',kind:'wall'},shift:true}),'element');
 assert.equal(planGesture({tool:'select',selected:'w',hit:null,shift:true}),'pan');
 assert.equal(planGesture({tool:'wall',shift:true}),'draw');
});
test('visible property labels, separate responsive catalog, and simplified 2D zoom',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/style.css',import.meta.url),'utf8');
 assert.match(html,/<title>Home Planner/);
 assert.match(html,/id="properties-label">Project properties/);
 assert.match(html,/id="three-properties-label">Project properties/);
 assert.doesNotMatch(html,/id="fit"|\+ Furniture/);
 assert.match(html,/<aside id="object-panel" class="object-panel"[\s\S]*?id="object-catalog"[\s\S]*?<\/aside>/);
 assert.match(css,/#app\.is-3d \.workspace:has\(\.object-panel\.catalog-open\)\{grid-template-columns:250px/);
 assert.match(css,/#app\.is-3d \.workspace\{flex-direction:column-reverse\}/);
});


test('near-centre transverse partition is cut in dollhouse view while the far partition stays full height',()=>{
 const walls=[w('front',0,8000,8000,8000),w('central',0,3700,8000,3700),w('rear',0,0,8000,0)];
 assert.deepEqual([...hiddenWalls(cutawayWalls(walls,[],{x:4000,z:4000}),{x:0,y:2,z:1})],['front','central']);
});
