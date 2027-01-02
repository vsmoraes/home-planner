/// <reference types="vite/client" />
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import type { Project } from '../../src/domain/domain-types';
import planner from '../../index.html?raw';
import '../../src/design-system/tokens.css';
import '../../src/design-system/components.css';
import '../../src/layout.css';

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
  // Daylight, walking and the sun run through the full renderer here, even
  // though Automatic would pick the light profile without a graphics card.
  setField('#graphics-quality', 'balanced');
  await until(
    () =>
      element('#three-canvas').dataset.quality === 'balanced' &&
      !element<HTMLButtonElement>('#walk-start').disabled,
  );
  click('#walk-start');
  const scene = element('#three-canvas');
  await until(() => scene.dataset.walking === 'true');
  await expect.poll(() => scene.dataset.light, { timeout: 40000 }).toMatch(/draft|ready/);
  setField('#walk-time', '9');
  await until(() => scene.dataset.sunHour === '9');
  const place = scene.dataset.walkPosition;
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', bubbles: true }));
  await until(() => scene.dataset.walkPosition !== place);
  document.dispatchEvent(new KeyboardEvent('keyup', { key: 'w', bubbles: true }));
  click('#walk-exit');
  expect(scene.dataset.walking).toBe('false');
  setField('#sun-north', '90');
  expect(saved().sun).toEqual({ north: 90 });
  click('#undo');
  expect(saved().sun).toBeUndefined();
  setField('#graphics-quality', 'performance');
  await until(
    () =>
      element('#three-canvas').dataset.quality === 'performance' &&
      !element<HTMLButtonElement>('#three-reset').disabled,
  );
  click('#furniture-catalog');
  setField('#furniture-search', 'double bed');
  expect(document.querySelector('[data-product="bed-double"]')).not.toBeNull();
  const before = saved().levels[0].furniture.length;
  click('[data-product="bed-double"]');
  if (document.querySelector('#catalog-place')) click('#catalog-place');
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
  await page.viewport(390, 844);
  await until(() => element('#app').dataset.layout === 'compact-sheet');
  click('#project-settings');
  const panel = element('#inspector');
  await until(() => panel.dataset.quickMode === 'pill');
  expect(panel.querySelector('.quick-property-name')?.textContent).toContain('Grid');
  click('#inspector .quick-property-value');
  await until(() => panel.dataset.quickMode === 'edit');
  setField('#f-grid', '0.55');
  expect(saved().grid).toBe(550);
  click('#inspector .quick-property-name');
  await until(() => panel.dataset.quickMode === 'picker');
  click('#inspector [data-property-key="toggle:showGrid"]');
  const beforeGrid = saved().showGrid;
  click('#inspector .quick-property-value');
  expect(saved().showGrid).toBe(!beforeGrid);
  click('#inspector .quick-property-name');
  click('#inspector [data-property-key="group:unit"]');
  click('#inspector .quick-property-value');
  click('#inspector [data-unit="imperial"]');
  await until(() => panel.dataset.quickMode === 'pill');
  expect(saved().unit).toBe('imperial');
  click('#inspector .quick-property-expand');
  await until(() => panel.dataset.quickMode === 'full');
  expect(element('.workspace').inert).toBe(true);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await until(() => panel.dataset.quickMode === 'pill');
  expect(element('.workspace').inert).toBe(false);
  click('#inspector .quick-property-close');
  await until(() => !panel.classList.contains('open'));
  await page.viewport(1280, 800);
  await until(() => element('#app').dataset.layout === 'desktop');
});
