import { test, expect } from '@playwright/test';

test('the context panel floats over the plan and steps between one and all properties', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const plan = page.locator('#plan');
  const element = plan.locator('[data-id]').first();
  await expect(element).toBeVisible();
  const before = await plan.boundingBox();
  const bounds = (await element.boundingBox())!;
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  const panel = page.locator('#inspector');
  await expect(panel).toHaveAttribute('data-quick-mode', 'pill');
  const box = (await panel.boundingBox())!,
    dock = (await page.locator('#mobile-dock').boundingBox())!;
  expect(box.x).toBe(12);
  expect(box.width).toBe(366);
  expect(box.y + box.height).toBeLessThanOrEqual(dock.y - 8);
  expect(await plan.boundingBox()).toEqual(before);
  // Icons sit in the exact centre of every round button.
  for (const name of ['.quick-property-close', '.quick-property-expand', '.quick-property-done']) {
    const button = panel.locator('.adaptive-identity ' + name);
    const offset = await button.evaluate((b) => {
      const a = b.getBoundingClientRect(),
        c = b.querySelector('svg')!.getBoundingClientRect();
      return [a.width, a.height, a.x + a.width / 2 - c.x - c.width / 2].map((v) => Math.round(v));
    });
    expect(offset).toEqual([44, 44, 0]);
    expect(await button.innerText()).toBe('');
  }
  await expect(panel.locator('#f-thickness-slider')).toBeVisible();
  await panel.locator('.adaptive-tabs [data-property-key=f-height]').click();
  await expect(panel.locator('#f-height-slider')).toBeVisible();
  await expect(panel.locator('#f-thickness')).toBeHidden();
  await expect(page.locator('.object-handle:visible')).toHaveCount(0);
  await panel.locator('.quick-property-expand').click();
  await expect(panel).toHaveAttribute('data-quick-mode', 'full');
  await expect(panel.locator('#f-thickness-slider')).toBeVisible();
  await expect(panel.locator('#f-clearLength')).toBeDisabled();
  await expect(panel.locator('.dimension-locked .dimension-reason').first()).toBeVisible();
  await panel.locator('.quick-property-done').click();
  await expect(panel).toBeHidden();
  expect(await plan.boundingBox()).toEqual(before);
});

test('project menu icons are centred', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const selector of ['#mobile-menu', '#undo', '#mobile-menu-close', '#project-menu-save']) {
    if (selector === '#mobile-menu-close') await page.locator('#mobile-menu').click();
    const offset = await page.locator(selector).evaluate((b) => {
      const a = b.getBoundingClientRect(),
        c = b.querySelector('svg')!.getBoundingClientRect();
      return [a.x + a.width / 2 - c.x - c.width / 2, a.y + a.height / 2 - c.y - c.height / 2];
    });
    for (const v of offset) expect(Math.abs(v)).toBeLessThan(0.6);
  }
});

for (const n of [1, 2, 3])
  test(
    'an object is rotated, resized, moved and unlocked on its outline ' + n,
    async ({ page }, testInfo) => {
      test.skip(
        !['chromium', 'mobile-chromium'].includes(testInfo.project.name),
        'WebGL regression on Chromium',
      );
      test.setTimeout(90_000);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await page.locator('[data-view="3d"]').click();
      await expect(page.locator('#three-canvas canvas')).toHaveCount(1, { timeout: 20_000 });
      const key = 'custom-home.project.v1';
      const sofa = () =>
        page.evaluate(
          (k) =>
            JSON.parse(localStorage.getItem(k)!).levels[0].furniture.find(
              (f: { product: string }) => f.product === 'sofa-3',
            ),
          key,
        );
      const original = await sofa();
      const camera = () => page.locator('#three-canvas').getAttribute('data-camera-matrix');
      const home = await camera();
      await page.locator('#adaptive-rooms').click();
      await page.locator('#precision-object').selectOption(original.id);
      const panel = page.locator('#design-inspector');
      await expect(panel).toBeVisible();
      await expect(page.locator('.contour-hull')).toHaveAttribute('d', /^M.+Z$/);
      const centre = async (selector: string) => {
        const b = (await page.locator(selector).boundingBox())!;
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      };
      const drag = async (from: { x: number; y: number }, dx: number, dy: number) => {
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 });
      };
      // Tap to turn a quarter.
      const rotate = await centre('.object-handle.handle-rotate');
      await page.mouse.click(rotate.x, rotate.y);
      await expect.poll(async () => (await sofa()).rotation).toBe((original.rotation + 90) % 360);
      await expect(panel.locator('[data-property-key=furniture-rotation]')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await page.locator('#undo').click();
      await expect.poll(async () => (await sofa()).rotation).toBe(original.rotation);
      // Drag to change the height; the panel follows live and one undo restores it.
      // The handles follow the undo on the next drawn frame.
      await expect
        .poll(async () => {
          const at = await centre('.object-handle.handle-rotate');
          return Math.hypot(at.x - rotate.x, at.y - rotate.y);
        })
        .toBeLessThan(1);
      await drag(await centre('.object-handle.handle-height'), 0, -40);
      await expect(panel.locator('#furniture-height')).toBeVisible();
      await expect(page.locator('.transform-readout')).toBeVisible();
      await expect(page.locator('.object-handle.handle-rotate')).toHaveCSS('opacity', '0');
      const live = Number(await panel.locator('#furniture-height').inputValue());
      expect(live).toBeGreaterThan(original.height / 1000);
      expect((await sofa()).height).toBe(original.height);
      await page.mouse.up();
      await expect.poll(async () => (await sofa()).height).toBeCloseTo(live * 1000, 0);
      await page.locator('#undo').click();
      await expect.poll(async () => (await sofa()).height).toBe(original.height);
      // Drag the object itself to move it.
      const bounds = JSON.parse(
        (await page.locator('#three-canvas').getAttribute('data-selection-bounds'))!,
      );
      await drag(
        { x: (bounds.left + bounds.right) / 2, y: (bounds.top + bounds.bottom) / 2 },
        40,
        30,
      );
      await page.mouse.up();
      await expect.poll(async () => (await sofa()).x).not.toBe(original.x);
      expect((await sofa()).width).toBe(original.width);
      await page.locator('#undo').click();
      await expect.poll(async () => (await sofa()).x).toBe(original.x);
      // Tapping the empty area deselects and returns to the previous view.
      expect(await camera()).not.toBe(home);
      await page.evaluate(() => (window as unknown as { DBG: string[] }).DBG.push('--- tap'));
      await page.mouse.click(195, 95);
      await expect(panel).toBeHidden();
      const near = (a: string | null, b: string | null) => {
        const [x, y] = [a, b].map((m) => JSON.parse(m!) as number[]);
        return Math.max(...x.map((v, i) => Math.abs(v - y[i])));
      };
      const began = Date.now();
      while (Date.now() - began < 25_000 && near(await camera(), home) > 0.01)
        await page.waitForTimeout(100);
      const log = await page.evaluate(() => (window as unknown as { DBG: string[] }).DBG);
      console.log('DIAG ms=' + (Date.now() - began) + ' diff=' + near(await camera(), home));
      for (const line of log.slice(-60)) console.log('DIAG ' + line);
      await expect.poll(async () => near(await camera(), home)).toBeLessThan(0.01);
      await page.locator('#adaptive-rooms').click();
      await page.locator('#precision-object').selectOption(original.id);
      await expect(panel).toBeVisible();
      // A locked object shows a single badge that unlocks it.
      await panel.locator('.quick-property-expand').click();
      await panel.locator('.editor-action-footer [data-command=precision-lock]').click();
      await expect.poll(async () => (await sofa()).locked).toBe(true);
      await panel.locator('.quick-property-expand').click();
      await expect(page.locator('.object-handle:visible')).toHaveCount(1);
      await expect(panel.locator('.dimension-reason:visible')).toHaveCount(1);
      const badge = await centre('.object-handle.handle-unlock');
      await page.mouse.click(badge.x, badge.y);
      await expect.poll(async () => (await sofa()).locked).toBeUndefined();
      // Deleting offers a one-tap undo.
      await panel.locator('.quick-property-expand').click();
      await panel.locator('.editor-action-footer [data-command=three-quick-delete]').click();
      await expect.poll(sofa).toBeUndefined();
      await page.locator('#toast button').click();
      await expect.poll(sofa).toEqual(original);
    },
  );

test('deselecting returns to the previous 3D view even if the object is framed during the tap', async ({
  page,
}, testInfo) => {
  test.skip(
    !['chromium', 'mobile-chromium'].includes(testInfo.project.name),
    'WebGL regression on Chromium',
  );
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('[data-view="3d"]').click();
  await expect(page.locator('#three-canvas canvas')).toHaveCount(1, { timeout: 20_000 });
  const camera = async () =>
    JSON.parse(
      (await page.locator('#three-canvas').getAttribute('data-camera-matrix'))!,
    ) as number[];
  const away = async (from: number[]) =>
    Math.max(...(await camera()).map((v, i) => Math.abs(v - from[i])));
  const home = await camera();
  const id = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('custom-home.project.v1')!).levels[0].furniture.find(
        (f: { product: string }) => f.product === 'sofa-3',
      ).id as string,
  );
  await page.locator('#adaptive-rooms').click();
  await page.locator('#precision-object').selectOption(id);
  const panel = page.locator('#design-inspector');
  await expect(panel).toBeVisible();
  await expect.poll(() => away(home)).toBeGreaterThan(1);
  const framed = await camera();
  // A slow device frames the selection again between pressing and releasing.
  await page.mouse.move(195, 95);
  await page.mouse.down();
  await panel.evaluate((el) => {
    el.style.height = '230px';
    document.dispatchEvent(
      new CustomEvent('planner:frame-selection', { detail: { view: 'three', framed: true } }),
    );
  });
  await expect.poll(() => away(framed)).toBeGreaterThan(0.001);
  await panel.evaluate((el) => (el.style.height = ''));
  await page.mouse.up();
  await expect(panel).toBeHidden();
  await expect.poll(() => away(home), { timeout: 15_000 }).toBeLessThan(0.01);
});

test('project windows place accessible icon actions on opposite ends', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#title-btn').click();
  const modal = page.locator('#modal');
  await expect(modal).toBeVisible();
  const cancel = modal.locator('.modal-header #cancel'),
    save = modal.locator('.modal-header #save-name');
  await expect(cancel).toHaveAccessibleName('Cancel');
  await expect(save).toHaveAccessibleName('Save name');
  await expect(cancel.locator('svg')).toBeVisible();
  await expect(save.locator('svg')).toBeVisible();
  expect(await cancel.innerText()).toBe('');
  expect(await save.innerText()).toBe('');
  expect((await cancel.boundingBox())!.x).toBeLessThan((await save.boundingBox())!.x);
  await modal.locator('#project-input').fill('Long project name for regression coverage');
  await save.click();
  await expect(modal).toBeHidden();
  await expect(page.locator('#project-name')).toHaveText(
    'Long project name for regression coverage',
  );
});
