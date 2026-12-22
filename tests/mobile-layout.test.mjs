import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sheetLevel,nextSheetLevel} from '../dist/mobile-layout.mjs';
import {contactShadowPlan} from '../dist/contact-shadows.mjs';
import {furnishedSample} from '../dist/model.mjs';
import {sceneGeometry} from '../dist/geometry3d.mjs';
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
