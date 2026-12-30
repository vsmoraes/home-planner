import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('measurement controls belong to both properties panels, not the top bar', () => {
  const header = html.slice(0, html.indexOf('<main'));
  assert.doesNotMatch(header, /data-unit=/);
  for (const id of ['inspector', 'design-inspector']) {
    const panel = html.match(new RegExp('<aside[^>]*id="' + id + '"[\\s\\S]*?</aside>'))?.[0];
    assert.ok(panel, id);
    for (const unit of ['metric', 'imperial'])
      assert.match(panel, new RegExp('data-unit="' + unit + '"'));
  }
  assert.match(html, /id="three-properties"[^>]*>/);
  assert.match(html, /id="inspector-toggle"[^>]*>/);
});

test('the header has exactly one view switch shared by both modes', () => {
  const groups = [
    ...html.matchAll(
      /<div class="navigation-controls">([\s\S]*?)<div class="zoom-controls[^"]*">/g,
    ),
  ];
  assert.equal(groups.length, 2);
  for (const [, group] of groups) {
    assert.doesNotMatch(group, /data-view=/);
  }
  assert.equal([...html.matchAll(/data-view=/g)].length, 2);
});

test('3D has no global object chooser and uses the same general properties as 2D', () => {
  const app = readFileSync(new URL('../src/app.mts', import.meta.url), 'utf8');
  const design = readFileSync(new URL('../src/design.mts', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /surface-picker|Choose object/);
  assert.doesNotMatch(design, /object-choice|surface-picker/);
  assert.match(app.replace(/\s+/g, ''), /projectProperties:\(\)=>generalProperties/);
  assert.match(app.replace(/\s+/g, ''), /else\{html\+=generalProperties\(\);\}/);
  assert.match(design, /else\s*\{\s*html\s*=\s*projectProperties\(\);\s*\}/);
  for (const field of [
    'Grid spacing',
    'Show grid',
    'Drawing grid & movement magnets',
    'Wall dimensions',
    'Wall thickness',
    'Wall / column height',
    'Plan summary',
  ])
    assert.ok(app.includes(field), field);
});

test('measurement choices are restricted to project inspector context and elevation buttons removed', () => {
  const app = readFileSync(new URL('../src/app.mts', import.meta.url), 'utf8');
  const design = readFileSync(new URL('../src/design.mts', import.meta.url), 'utf8');
  assert.match(
    app.replace(/\s+/g, ''),
    /measurement-settings'\)\.hidden=title!=='Projectproperties'/,
  );
  assert.match(design, /if\s*\(settings\)\s*settings\.hidden\s*=\s*!!selection/);
  assert.doesNotMatch(design, /raise-opening|lower-opening/);
  assert.match(app.replace(/\s+/g, ''), /dimensionFieldMarkup\(/);
  assert.match(design, /dimensionFieldMarkup\(/);
});

test('2D selected-element deletion is visible directly on the canvas and undoable', () => {
  const app = readFileSync(new URL('../src/app.mts', import.meta.url), 'utf8');
  assert.match(html, /id="quick-delete"[^>]*hidden/);
  assert.match(app.replace(/\s+/g, ''), /\$\('#quick-delete'\).hidden=!obj/);
  assert.match(app.replace(/\s+/g, ''), /\$\('#quick-delete'\).onclick=deleteSelected/);
  assert.match(
    app.replace(/\s+/g, ''),
    /functiondeleteSelected\(\).*mutate\(\(\)=>\{M\.removeElement/,
  );
});

test('3D has a single catalog launcher in the shared interior editing rail', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  const design = readFileSync(new URL('../src/design.mts', import.meta.url), 'utf8');
  const context = html.slice(
    html.indexOf('id="three-edit-tools"'),
    html.indexOf('id="view-options-panel"'),
  );
  assert.match(
    context,
    /id="furniture-catalog"[^>]*aria-expanded="false"[^>]*aria-controls="object-panel"/,
  );
  assert.equal([...html.matchAll(/id="furniture-catalog"/g)].length, 1);
  assert.doesNotMatch(html + design, /three-select-tool|object-panel-heading/);
  assert.match(html, /id="object-panel" class="object-panel"/);
  assert.match(css, /\.object-panel:not\(\.catalog-open\)\{display:none\}/);
  assert.match(css, /#furniture-catalog\{display:none\}/);
  assert.match(readFileSync(new URL('../src/ui/studio-controls.css', import.meta.url), 'utf8'), /data-layout=compact-side/);
  assert.match(design, /catalogPanel\.classList\.toggle\('catalog-open',\s*catalogOpen\)/);
  assert.match(
    design,
    /\$\('#catalog-close'\)\.onclick\s*=\s*\(event\)\s*=>\s*\{[\s\S]*?catalogOpen\s*=\s*false;\s*renderCatalog\(\)/,
  );
});
