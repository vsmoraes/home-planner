import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeAppearance,resolveAppearance,palettes,themeDrawing} from '../dist/appearance.mjs';
test('appearance supports light, dark and automatic system preferences',()=>{
 assert.equal(normalizeAppearance('unexpected'),'system');
 assert.equal(resolveAppearance('system',true),'dark');
 assert.equal(resolveAppearance('system',false),'light');
 assert.equal(resolveAppearance('light',true),'light');
 assert.equal(resolveAppearance('dark',false),'dark');
});
test('drawing colors follow appearance without changing dimension values or coordinates',()=>{
 const original='<polygon points="0,10 20,30" fill="#40545d"/><text fill="#607e89" stroke="#f8fafb">5.10 m</text>';
 const dark=themeDrawing(original,'dark');
 assert.match(dark,/points="0,10 20,30"/);assert.match(dark,/5\.10 m/);
 assert.ok(dark.includes(palettes.dark.wall));assert.ok(dark.includes(palettes.dark.paper));
 assert.notEqual(dark,themeDrawing(original,'light'));
});
test('both properties panels expose all appearance choices',()=>{
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 for(const id of ['inspector','design-inspector']){
  const panel=html.match(new RegExp('<aside[^>]*id="'+id+'"[\\s\\S]*?</aside>'))[0];
  for(const mode of ['light','dark','system'])assert.ok(panel.includes('data-appearance="'+mode+'"'));
 }
});
