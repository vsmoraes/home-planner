import { expect, test, type Locator } from '@playwright/test';
const key = 'custom-home.project.v1';
/** Windows grow with a small overshoot: measure them once they are at rest. */
const atRest = (locator: Locator) =>
  locator.evaluate((node) =>
    Promise.all(node.getAnimations().map((animation) => animation.finished)).then(() => {}),
  );

test('loads the furnished example and persists the project on reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#plan [data-id]').first()).toBeVisible();
  const original = await page.evaluate((k) => localStorage.getItem(k), key);
  expect(original).not.toBeNull();
  const project = JSON.parse(original!);
  expect(project.version).toBe(1);
  expect(project.levels[0].furniture).toHaveLength(80);
  await page.reload();
  await expect(page.locator('#plan [data-id]').first()).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(original);
  expect(errors).toEqual([]);
});

test('unified two-view navigation and project compatibility', async ({ page }) => {
  await page.goto('/');
  const saved = await page.evaluate((k) => localStorage.getItem(k), key);
  const header = page.locator('.topbar');
  await expect(header.locator('[data-view]')).toHaveCount(2);
  await expect(header.locator('[data-view="2d"]')).toBeVisible();
  await expect(header.locator('[data-view="3d"]')).toBeVisible();
  await expect(page.locator('#plan [data-furniture-id] [data-symbol-part]').first()).toBeVisible();
  const mobile = page.locator('#mobile-menu');
  if (await mobile.isVisible()) await mobile.click();
  await page.locator('#project-btn').click();
  await expect(page.locator('#photo-studio')).toHaveCount(0);
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(saved);
});

test('panning after reload preserves SVG model nodes and saved project', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#plan [data-id]').first()).toBeVisible();
  const original = await page.evaluate((k) => localStorage.getItem(k), key);
  await page.reload();
  const plan = page.locator('#plan');
  const selectors = ['[data-id]', '[data-furniture-id]', '[data-room-dimension]'];
  const nodes = [];
  for (const selector of selectors) {
    const node = await plan.locator(selector).first().elementHandle();
    expect(node).not.toBeNull();
    nodes.push(node!);
  }
  const view = await plan.getAttribute('viewBox');
  const rect = await plan.boundingBox();
  expect(rect).not.toBeNull();
  const x = rect!.x + rect!.width / 2;
  const y = rect!.y + rect!.height / 2;
  await page.keyboard.down('Shift');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 25, y + 18, { steps: 10 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect(plan).not.toHaveAttribute('viewBox', view!);
  for (let i = 0; i < selectors.length; i++) {
    expect(
      await nodes[i].evaluate(
        (node, selector) => node === document.querySelector('#plan ' + selector),
        selectors[i],
      ),
    ).toBe(true);
    await nodes[i].dispose();
  }
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(original);
});

test('desktop graphics preferences rebuild a single renderer without changing saved data', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'GPU smoke runs on desktop Chromium');
  test.setTimeout(90_000);
  await page.goto('/');
  const saved = await page.evaluate((k) => localStorage.getItem(k), key);
  await page.locator('[data-view="3d"]').click();
  const host = page.locator('#three-canvas');
  await expect(host.locator('canvas')).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator('#three-edit-tools')).toBeVisible();
  await expect(page.locator('#studio-select')).toBeVisible();
  await expect(page.locator('[data-transform="move"]')).toBeDisabled();
  const rail = (await page.locator('#three-edit-tools').boundingBox())!;
  const scene = (await host.boundingBox())!;
  expect(scene.x).toBeLessThanOrEqual(rail.x);
  expect(scene.x + scene.width).toBeGreaterThan(rail.x + rail.width);
  await testInfo.attach('precision-studio-3d', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
  await page.locator('#view-options').click();
  await page.locator('#graphics-quality').selectOption('performance');
  await expect(host).toHaveAttribute('data-quality', 'performance');
  await page.locator('#view-options').click();
  await page.locator('#graphics-quality').selectOption('ultra');
  await expect(host).toHaveAttribute('data-quality', 'ultra');
  await expect(host.locator('canvas')).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem('home-planner.graphics.v1'))).toBe('ultra');
  await page.locator('[data-view="2d"]').click();
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(saved);
});

test('Precision Studio workspace and drawing keep a compact frame', async ({ page }, testInfo) => {
  await page.goto('/');
  const plan = page.locator('#plan');
  await expect(plan.locator('[data-room-paper]').first()).toBeVisible();
  await expect(plan.locator('[data-envelope-dimensions]')).toBeVisible();
  const viewport = page.viewportSize()!;
  const header = (await page.locator('.topbar').boundingBox())!;
  const canvas = (await plan.boundingBox())!;
  expect(header.height).toBeLessThanOrEqual(60);
  expect(canvas.height).toBeGreaterThan(viewport.height * 0.75);
  const paper = (await plan.locator('[data-room-paper]').first().boundingBox())!;
  expect(paper.width).toBeGreaterThan(45);
  const envelope = (await plan.locator('[data-envelope-dimensions]').boundingBox())!;
  expect(envelope.x).toBeGreaterThanOrEqual(canvas.x - 1);
  expect(envelope.x + envelope.width).toBeLessThanOrEqual(canvas.x + canvas.width + 1);
  const more = page.locator('#more-tools');
  await expect(more).toBeVisible();
  await more.click();
  await expect(page.locator('[data-tool="label"]')).toBeVisible();
  await more.click();
  if (viewport.width > 900) {
    const rail = (await page.locator('.tools-panel').boundingBox())!;
    expect(rail.width).toBeLessThanOrEqual(120);
  } else {
    const dock = (await page.locator('#mobile-dock').boundingBox())!;
    expect(dock.height).toBeLessThanOrEqual(76);
    expect(dock.y + dock.height).toBeCloseTo(viewport.height - 14, 0);
  }
  await testInfo.attach('precision-studio-2d', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
});

test('drawing controls use separate layout slots and the project menu is exclusive', async ({
  page,
}) => {
  await page.goto('/');
  const plan = page.locator('#plan'),
    more = page.locator('#more-tools'),
    menu = page.locator('#drawing-extra-tools');
  const before = (await plan.boundingBox())!;
  await more.click();
  await expect(menu).toBeVisible();
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('[data-tool="label"]')).toBeVisible();
  await atRest(menu);
  const after = (await plan.boundingBox())!,
    panel = (await menu.boundingBox())!;
  const mobile = page.viewportSize()!.width <= 900;
  if (mobile) {
    // Menus float over the plan, which keeps its size and position.
    expect(after).toEqual(before);
    const dock = (await page.locator('#mobile-dock').boundingBox())!;
    expect(panel.y + panel.height).toBeLessThanOrEqual(dock.y + 1);
    await page.locator('#mobile-menu').click();
    await expect(menu).toBeHidden();
    await expect(page.locator('#mobile-menu-panel')).toBeVisible();
    await expect(page.locator('#studio-project-grid button')).toHaveCount(6);
    await page.locator('#mobile-menu-close').click();
    await expect(page.locator('#mobile-menu-panel')).toBeHidden();
    // Opening the menu from an active inspector must close the inspector
    // before showing the menu. Undo/redo must remain accessible.
    await page.locator('#mobile-menu').click();
    await page.locator('#project-settings').click();
    await expect(page.locator('#inspector')).toBeVisible();
    await page.locator('#inspector .quick-property-expand').click();
    await page.locator('#inspector [data-unit="imperial"]').click();
    await page.locator('#undo').click();
    await page.locator('#mobile-menu').click();
    await expect(page.locator('#inspector')).toBeHidden();
    await expect(page.locator('#mobile-menu-panel')).toBeVisible();
    await page.locator('#redo').click();
    await expect(page.locator('#mobile-menu-panel')).toBeHidden();
    expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).unit, key)).toBe(
      'imperial',
    );
  } else {
    expect(after.width).toBeLessThan(before.width);
    expect(panel.x + panel.width).toBeLessThanOrEqual(after.x + 1);
    await page.locator('#drawing-extra-close').click();
  }
  await expect(menu).toBeHidden();
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize()!.width,
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await more.click();
  const duration = await menu.evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
  expect(duration).toBeLessThanOrEqual(0.001);
});

test('short landscape uses a side menu and preserves drawing height', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  const plan = page.locator('#plan'),
    menu = page.locator('#drawing-extra-tools');
  const before = (await plan.boundingBox())!;
  await page.locator('#more-tools').click();
  await expect(menu).toBeVisible();
  await atRest(menu);
  const after = (await plan.boundingBox())!,
    panel = (await menu.boundingBox())!;
  expect(after).toEqual(before);
  const dock = (await page.locator('#mobile-dock').boundingBox())!;
  expect(panel.x).toBeGreaterThanOrEqual(dock.x + dock.width);
  expect(panel.x + panel.width).toBeLessThanOrEqual(before.width);
  expect(panel.y + panel.height).toBeLessThanOrEqual(before.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(844);
});

test('selected 2D element actions are reachable without canvas overlays', async ({ page }) => {
  await page.goto('/');
  const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), key);
  const plan = page.locator('#plan');
  const wall = page.locator('#plan [data-id="' + saved.levels[0].walls[0].id + '"]').first();
  const box = (await wall.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const mobile = page.viewportSize()!.width <= 900;
  const inspector = page.locator('#inspector');
  if (mobile) {
    await expect(page.locator('#studio-selection-bar')).toBeHidden();
    await expect(inspector).toHaveAttribute('data-quick-mode', 'pill');
    await expect(inspector).toBeVisible();
    await expect(page.locator('#inspector [data-property-key]:visible').first()).toBeVisible();
    await expect(page.locator('.object-handle:visible')).toHaveCount(0);
    await inspector.locator('.quick-property-expand').click();
    await expect(inspector).toHaveAttribute('data-quick-mode', 'full');
    await expect(inspector).toBeVisible();
    await expect(plan).toBeVisible();
  } else {
    await expect(inspector).toBeVisible();
    await expect(inspector.locator('.editor-preview')).toBeVisible();
  }
  await inspector.locator('[data-editor-tab=size]').click();
  await expect(page.locator('#f-clearLength')).toBeVisible();
  await inspector.locator('[data-editor-tab=position]').click();
  await expect(page.locator('#f-ax')).toBeVisible();
  await expect(page.locator('#f-clearLength')).toBeHidden();
  if (mobile) {
    await inspector.locator('.quick-property-expand').click();
    await expect(inspector).toHaveAttribute('data-quick-mode', 'pill');
    await expect(inspector).toBeVisible();
    await inspector.locator('.quick-property-expand').click();
    await expect(inspector).toHaveAttribute('data-quick-mode', 'full');
  }
  await inspector.locator('.editor-action-footer [data-command=quick-delete]').click();
  expect(
    await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).levels[0].walls.length, key),
  ).toBe(saved.levels[0].walls.length - 1);
  await page.locator('#undo').click();
  expect(
    await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).levels[0].walls.length, key),
  ).toBe(saved.levels[0].walls.length);
});

test('3D selection actions use a reserved inspector or mobile sheet and preserve object history', async ({
  page,
}, testInfo) => {
  test.skip(
    !['chromium', 'mobile-chromium'].includes(testInfo.project.name),
    'WebGL regression on Chromium',
  );
  test.setTimeout(90_000);
  await page.goto('/');
  const initial = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)!).levels[0].furniture.length,
    key,
  );
  const mobile = page.viewportSize()!.width <= 900;
  await page.locator('[data-view="3d"]').click();
  await expect(page.locator('#three-canvas canvas')).toHaveCount(1, { timeout: 20_000 });
  const idleScene = await page.locator('#three-canvas').boundingBox();
  const idleDock = mobile ? await page.locator('#mobile-dock').boundingBox() : null;
  await page.locator('#furniture-catalog').click();
  const category = page.locator('#catalog-category');
  await expect(category).toBeVisible();
  const allCount = await page.locator('#object-catalog [data-product]').count();
  await category.selectOption({ index: 1 });
  expect(await page.locator('#object-catalog [data-product]').count()).toBeLessThan(allCount);
  await category.selectOption('All');
  await expect(page.locator('#object-catalog [data-product]')).toHaveCount(allCount);
  expect(
    await page.locator('#object-catalog').evaluate((el) => getComputedStyle(el).overflowY),
  ).toBe('auto');
  await page.locator('#furniture-search').fill('double bed');
  await page.locator('[data-product="bed-double"]').click();
  {
    await expect(page.locator('#catalog-place')).toBeVisible();
    expect(
      await page.evaluate(
        (k) => JSON.parse(localStorage.getItem(k)!).levels[0].furniture.length,
        key,
      ),
    ).toBe(initial);
    await page.locator('#catalog-place').click();
  }
  expect(
    await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)!).levels[0].furniture.length,
      key,
    ),
  ).toBe(initial + 1);
  const inspector = page.locator('#design-inspector');
  if (mobile) {
    await expect(page.locator('#studio-selection-bar')).toBeHidden();
    await expect(inspector).toBeVisible();
    await expect(inspector).toHaveAttribute('data-quick-mode', 'pill');
    for (const kind of ['rotate', 'height'])
      await expect(page.locator('.object-handle.handle-' + kind)).toBeVisible();
    await expect(page.locator('.object-handle.handle-resize:visible')).toHaveCount(2);
    await expect(page.locator('#app')).toHaveClass(/three-adaptive/);
    await expect(page.locator('#mobile-dock')).toBeVisible();
    const scene = await page.locator('#three-canvas').boundingBox();
    expect(scene).toEqual(idleScene);
    expect(await page.locator('#mobile-dock').boundingBox()).toEqual(idleDock);
    await inspector.locator('.quick-property-expand').click();
    await expect(inspector).toHaveAttribute('data-quick-mode', 'full');
    await expect(inspector).toBeVisible();
    // The panel floats: the scene keeps running behind it.
    expect(await page.locator('#three-canvas').boundingBox()).toEqual(scene);
    await expect(page.locator('#three-canvas canvas')).toBeVisible();
  } else {
    if (!(await inspector.isVisible())) await page.locator('#studio-selection-edit').click();
    await expect(inspector).toBeVisible();
  }
  await inspector.locator('[data-editor-tab=size]').click();
  if (mobile) await expect(inspector.locator('.editor-preview')).toBeHidden();
  else await expect(inspector.locator('.editor-preview')).toBeVisible();
  await expect(page.locator('#furniture-width')).toBeVisible();
  await expect(page.locator('#furniture-width-slider')).toBeVisible();
  await inspector.locator('[data-editor-tab=appearance]').click();
  await expect(inspector.locator('.material-swatch').first()).toBeVisible();
  await testInfo.attach('object-properties', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
  await inspector.locator('.editor-action-footer [data-command=quick-duplicate]').click();
  expect(
    await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)!).levels[0].furniture.length,
      key,
    ),
  ).toBe(initial + 2);
  await page.locator('#undo').click();
  expect(
    await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)!).levels[0].furniture.length,
      key,
    ),
  ).toBe(initial + 1);
});
