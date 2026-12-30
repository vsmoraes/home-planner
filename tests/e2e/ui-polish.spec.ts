import { expect, test } from '@playwright/test';

const projectKey = 'custom-home.project.v1';
const viewports = [
  { width: 320, height: 640, layout: 'compact-sheet' },
  { width: 390, height: 844, layout: 'compact-sheet' },
  { width: 844, height: 390, layout: 'compact-side' },
  { width: 932, height: 430, layout: 'compact-side' },
  { width: 1024, height: 768, layout: 'desktop' },
  { width: 1366, height: 768, layout: 'desktop' },
];

for (const { width, height, layout } of viewports) {
  test(`workspace fits ${width} × ${height} (${layout})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('#app')).toHaveAttribute('data-layout', layout);
    const compact = layout !== 'desktop';
    if (compact) {
      await page.locator('#mobile-menu').click();
      await page.locator('#project-settings').click();
    } else {
      await page.locator('#more-tools').click();
      await page.locator('#drawing-extra-grid [data-command=project-settings]').click();
    }
    const inspector = page.locator('#inspector');
    await expect(inspector).toBeVisible();
    if (layout === 'compact-sheet') await inspector.locator('.sheet-grip').press('End');
    const plan = (await page.locator('#plan').boundingBox())!;
    const panel = (await inspector.boundingBox())!;
    expect(plan.height).toBeGreaterThan(35);
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(width + 1);
    expect(panel.y + panel.height).toBeLessThanOrEqual(height + 1);
    await expect(inspector.locator('#close-inspector')).toBeInViewport();
    if (layout === 'compact-sheet') expect(plan.y + plan.height).toBeLessThanOrEqual(panel.y + 2);
    else expect(plan.x + plan.width).toBeLessThanOrEqual(panel.x + 2);
    const root = await page.evaluate(() => ({
      w: document.documentElement.scrollWidth,
      h: document.documentElement.scrollHeight,
      x: scrollX,
      y: scrollY,
    }));
    expect(root).toEqual({ w: width, h: height, x: 0, y: 0 });
    const body = inspector.locator('.properties');
    expect(await body.evaluate((el) => getComputedStyle(el).overflowY)).toBe('auto');
    expect(await body.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    if (compact) {
      const dock = page.locator('#mobile-dock');
      const bounds = (await dock.boundingBox())!;
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(height + 1);
      for (const selector of [
        '[data-tool=select]',
        '[data-tool=wall]',
        '[data-tool=door]',
        '[data-tool=measure]',
        '#more-tools',
      ]) {
        const box = (await dock.locator(selector).boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(bounds.x - 1);
        expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
      }
    }
    if (layout === 'compact-sheet') {
      await inspector.locator('.sheet-grip').press('Home');
      await expect(inspector).toHaveAttribute('data-sheet', 'collapsed');
      await expect(body).toBeHidden();
      await inspector.locator('.sheet-grip').press('ArrowUp');
      await expect(inspector).toHaveAttribute('data-sheet', 'compact');
      await expect(body).toBeVisible();
    }
  });
}

test('exact entry, keyboard slider and step buttons share one value and undo history', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  await page.locator('#more-tools').click();
  await page.locator('#drawing-extra-grid [data-command=project-settings]').click();
  const field = page.locator('#f-grid');
  const slider = page.locator('#f-grid-slider');
  const readGrid = () =>
    page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).grid, projectKey);
  await field.fill('0.50');
  await field.press('Enter');
  await expect.poll(readGrid).toBe(500);
  await expect(slider).toHaveValue('500');
  const step = Number(await slider.getAttribute('data-quantum'));
  await slider.press('ArrowRight');
  await expect.poll(readGrid).toBe(500 + step);
  await field.locator('xpath=../..').locator('[data-dimension-step="1"]').click();
  await expect.poll(readGrid).toBe(500 + 2 * step);
  await page.locator('#undo').click();
  await expect.poll(readGrid).toBe(500 + step);
  await page.locator('#undo').click();
  await expect.poll(readGrid).toBe(500);
  await field.fill('0');
  await field.press('Enter');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  expect(await readGrid()).toBe(500);
  await field.fill('0.75');
  await field.press('Escape');
  await expect(field).toHaveValue('0.50');
  expect(await readGrid()).toBe(500);
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  const before = await slider.getAttribute('aria-valuetext');
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(slider).not.toHaveAttribute('aria-valuetext', before!);
  await page.locator('#undo').click();
  await expect.poll(readGrid).toBe(500);
});

test('short landscape catalog and 3D inspector keep the scene and all controls visible', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'WebGL regression on desktop Chromium');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('[data-view="3d"]').click();
  await expect(page.locator('#three-canvas canvas')).toHaveCount(1, { timeout: 20_000 });
  await page.locator('#furniture-catalog').click();
  const catalog = page.locator('#object-panel');
  await expect(catalog).toBeVisible();
  await page.locator('#furniture-search').fill('double bed');
  await page.setViewportSize({ width: 932, height: 430 });
  await expect(page.locator('#app')).toHaveAttribute('data-layout', 'compact-side');
  await expect(page.locator('#furniture-search')).toHaveValue('double bed');
  const catalogBox = (await catalog.boundingBox())!;
  const sceneBox = (await page.locator('#three-canvas').boundingBox())!;
  expect(catalogBox.x + catalogBox.width).toBeLessThanOrEqual(sceneBox.x + 1);
  expect(sceneBox.x + sceneBox.width).toBeLessThanOrEqual(933);
  await expect(page.locator('#catalog-category')).toBeInViewport();
  await page.locator('[data-product=bed-double]').click();
  await page.locator('#studio-selection-edit').click();
  const inspector = page.locator('#design-inspector');
  await expect(inspector).toBeVisible();
  const panel = (await inspector.boundingBox())!;
  const resized = (await page.locator('#three-canvas').boundingBox())!;
  expect(resized.x + resized.width).toBeLessThanOrEqual(panel.x + 1);
  expect(panel.x + panel.width).toBeLessThanOrEqual(933);
  const width = page.locator('#furniture-width');
  await width.fill('1.80');
  await width.press('Enter');
  await expect(page.locator('#furniture-width-slider')).toHaveValue('1800');
  await expect
    .poll(() =>
      page.evaluate(
        (k) => JSON.parse(localStorage.getItem(k)!).levels[0].furniture.at(-1).width,
        projectKey,
      ),
    )
    .toBe(1800);
  await page.locator('#design-close').click();
  await expect(inspector).toBeHidden();
});
