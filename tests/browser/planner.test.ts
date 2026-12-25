/// <reference types="vite/client" />
import { expect, test } from 'vitest';
import type { Project } from '../../src/domain/domain-types';
import planner from '../../index.html?raw';
import '../../src/style.css';

const storageKey = 'custom-home.project.v1';
function element<T extends HTMLElement = HTMLElement>(selector: string): T {
  const value = document.querySelector<T>(selector);
  if (!value) throw new Error('Missing ' + selector);
  return value;
}
function click(selector: string) {
  element(selector).click();
}
function setField(selector: string, value: string) {
  const field = element<HTMLInputElement>(selector);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
}
function saved(): Project {
  return JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Project;
}
async function until(check: () => boolean) {
  await expect.poll(check, { timeout: 20000 }).toBe(true);
}
test('real planner DOM: project history, exact wall drawing, settings, variations and 3D object editing', async () => {
  localStorage.clear();
  sessionStorage.clear();
  const documentSource = new DOMParser().parseFromString(planner, 'text/html');
  const base = document.createElement('base');
  base.href = '/';
  document.head.append(base);
  document.head.append(documentSource.querySelector('meta[name=theme-color]')!);
  document.body.innerHTML = documentSource.body.innerHTML;
  await import('../../src/app.mjs');
  const original = saved();
  expect(original.levels[0].furniture).toHaveLength(80);
  click('#project-settings');
  setField('#f-grid', '0.5');
  expect(saved().grid).toBe(500);
  click('#undo');
  expect(saved().grid).toBe(original.grid);
  click('#redo');
  expect(saved().grid).toBe(500);
  click('#grid-toggle');
  expect(saved().showGrid).toBe(!original.showGrid);
  click('#snap-toggle');
  expect(saved().snap).toBe(!original.snap);
  click('#dim-toggle');
  expect(saved().showDimensions).toBe(!original.showDimensions);
  click('#zoom-in');
  click('#zoom-out');
  click('#fit-btn');
  click('#title-btn');
  setField('#project-input', 'Browser test house');
  click('#save-name');
  expect(saved().name).toBe('Browser test house');
  click('#project-btn');
  click('#variations');
  setField('#variation-name', 'Alternative');
  click('#create-variation');
  expect(saved().variationOf).toBe(original.id);
  click('#project-btn');
  click('#new');
  click('#confirm-new');
  expect(saved().levels[0].walls).toHaveLength(0);
  click('[data-tool=wall]');
  click('#inspector-toggle');
  setField('#f-drawLength', '4');
  click('#add-exact-wall');
  expect(saved().levels[0].walls).toHaveLength(1);
  click('#undo');
  expect(saved().levels[0].walls).toHaveLength(0);
  click('#redo');
  expect(saved().levels[0].walls).toHaveLength(1);
  click('#project-btn');
  click('#example');
  click('#confirm-new');
  expect(saved().levels[0].furniture).toHaveLength(80);
  click('[data-view="3d"]');
  await until(() => !!document.querySelector('#three-canvas canvas'));
  await until(() => !element<HTMLButtonElement>('#three-reset').disabled);
  click('#three-cutaway');
  click('#three-reset');
  click('#three-plus');
  click('#three-minus');
  click('#furniture-catalog');
  setField('#furniture-search', 'double bed');
  expect(document.querySelector('[data-product="bed-double"]')).not.toBeNull();
  const before = saved().levels[0].furniture.length;
  click('[data-product="bed-double"]');
  expect(saved().levels[0].furniture).toHaveLength(before + 1);
  click('#three-properties');
  const item = saved().levels[0].furniture.at(-1)!;
  setField('#furniture-width', '1.8');
  expect(saved().levels[0].furniture.find((o) => o.id === item.id)?.width).toBe(1800);
  click('#undo');
  expect(saved().levels[0].furniture.find((o) => o.id === item.id)?.width).toBe(item.width);
  click('#redo');
  expect(saved().levels[0].furniture.find((o) => o.id === item.id)?.width).toBe(1800);
  click('#three-quick-delete');
  expect(saved().levels[0].furniture).toHaveLength(before);
  click('[data-view="2d"]');
  expect(document.querySelectorAll('#plan [data-furniture-id]')).toHaveLength(before);
});
