import { expect, test } from '@playwright/test';
const key = 'custom-home.project.v1';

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
  expect(scene.x).toBeGreaterThanOrEqual(rail.x + rail.width - 1);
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
  expect(header.height).toBeLessThanOrEqual(56);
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
    expect(dock.y + dock.height).toBeCloseTo(viewport.height, 0);
  }
  await testInfo.attach('precision-studio-2d', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
});
