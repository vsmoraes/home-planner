import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');

test('measurement controls belong to both properties panels, not the top bar',()=>{
  const header=html.slice(0,html.indexOf('<main'));
  assert.doesNotMatch(header,/data-unit=|data-view=/);
  for(const id of ['inspector','design-inspector']){
    const panel=html.match(new RegExp('<aside[^>]*id="'+id+'"[\\s\\S]*?</aside>'))?.[0];
    assert.ok(panel,id);
    for(const unit of ['metric','imperial'])assert.match(panel,new RegExp('data-unit="'+unit+'"'));
  }
  assert.match(html,/id="three-properties"[^>]*>/);
  assert.match(html,/id="inspector-toggle"[^>]*>/);
});

test('each mode has both view buttons immediately alongside its zoom controls',()=>{
  const groups=[...html.matchAll(/<div class="navigation-controls">([\s\S]*?)<div class="zoom-controls[^"]*">/g)];
  assert.equal(groups.length,2);
  for(const [,group] of groups){
    assert.match(group,/data-view="2d"/);
    assert.match(group,/data-view="3d"/);
  }
  assert.equal([...html.matchAll(/data-view=/g)].length,4);
});
