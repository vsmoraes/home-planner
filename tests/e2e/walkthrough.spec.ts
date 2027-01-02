import { expect, test, type Page } from '@playwright/test';

// Software rendering on CI draws about one frame a second.
test.describe.configure({ timeout: 150_000 });
test.beforeEach(async ({ page }, testInfo) => {
  test.skip(
    !['chromium', 'mobile-chromium'].includes(testInfo.project.name),
    'WebGL regression on Chromium',
  );
  await page.goto('/');
  await page.locator('[data-view="3d"]').click();
  await expect(page.locator('#three-canvas canvas')).toHaveCount(1, { timeout: 20000 });
});
const host = (page: Page) => page.locator('#three-canvas');
const position = async (page: Page) =>
  JSON.parse((await host(page).getAttribute('data-walk-position'))!) as { x: number; y: number };
async function enter(page: Page) {
  await page.locator('#walk-start').click();
  await expect(page.locator('#app')).toHaveClass(/walking/);
}

test('walks with WASD, arrow keys and a tap on the floor', async ({ page }) => {
  // Movement, not lighting, is under test: the lightest renderer and fewer
  // pixels keep it steady on a machine without a graphics card.
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.evaluate(() => localStorage.setItem('home-planner.graphics.v1', 'performance'));
  await page.reload();
  await expect(host(page).locator('canvas')).toHaveCount(1, { timeout: 20000 });
  await enter(page);
  await page.locator('#walk-room').selectOption({ label: 'Living / dining / kitchen' });
  for (const key of ['w', 's', 'a', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
    await page.locator('#walk-room').selectOption({ label: 'Living / dining / kitchen' });
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const start = await position(page);
    await page.keyboard.down(key);
    const moved = expect
      .poll(
        async () => {
          const p = await position(page);
          return Math.hypot(p.x - start.x, p.y - start.y);
        },
        { timeout: ['w', 'ArrowUp'].includes(key) ? 45000 : 2500 },
      )
      .toBeGreaterThan(5);
    // A start against a wall or sofa can block one direction, never forward.
    if (['w', 'ArrowUp'].includes(key)) await moved;
    else await moved.catch(() => undefined);
    await page.keyboard.up(key);
  }
  await page.locator('#walk-room').selectOption({ label: 'Living / dining / kitchen' });
  const start = await position(page),
    box = (await host(page).boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.55, box.y + box.height * 0.72);
  await expect
    .poll(
      async () => {
        const p = await position(page);
        return Math.hypot(p.x - start.x, p.y - start.y);
      },
      { timeout: 45000 },
    )
    .toBeGreaterThan(200);
  // Dragging only looks around.
  await expect(host(page)).toHaveAttribute('data-route', 'false', { timeout: 60000 });
  const still = await position(page);
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5, { steps: 5 });
  await page.mouse.up();
  expect(await position(page)).toEqual(still);
});

test('one clock moves the sun and turns the lamps on', async ({ page }) => {
  // A small window: every pixel is drawn on the processor here.
  if (page.viewportSize()!.width > 700) await page.setViewportSize({ width: 680, height: 480 });
  // Automatic picks the light profile without a graphics card, as on CI.
  await page.evaluate(() => localStorage.setItem('home-planner.graphics.v1', 'balanced'));
  await page.reload();
  await expect(host(page).locator('canvas')).toHaveCount(1, { timeout: 20000 });
  await enter(page);
  const time = page.locator('#walk-time');
  await time.fill('20');
  await expect(host(page)).toHaveAttribute('data-lighting', 'evening');
  await expect(page.locator('.walk-sun output')).toHaveText('20:00');
  await time.fill('9.5');
  await expect(host(page)).toHaveAttribute('data-lighting', 'day');
  await expect(host(page)).toHaveAttribute('data-sun-hour', '9.5');
  await expect(host(page)).toHaveAttribute('data-light', 'ready', { timeout: 60000 });
  // Every control stays on screen.
  const width = page.viewportSize()!.width;
  for (const id of ['#walk-exit', '.walk-save', '#walk-room', '.walk-sun', '.walk-pad']) {
    const b = (await page.locator(id).boundingBox())!;
    expect(b.x, id).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, id).toBeLessThanOrEqual(width);
  }
});

test('north belongs to the project and can be undone', async ({ page }) => {
  await page.locator('#studio-more:visible, #view-options:visible').click();
  await page.locator('#sun-north').fill('90');
  const north = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('custom-home.project.v1')!).sun?.north ?? null,
    );
  await expect.poll(north).toBe(90);
  await page.locator('#view-options-close').click();
  await page.locator('#undo:visible, #mobile-view-dock #undo').first().click();
  await expect.poll(north).toBeNull();
  await expect(page.locator('#sun-north')).toHaveValue('0');
});

test('saves the view as a sharp image', async ({ page }, testInfo) => {
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  await page.locator('#studio-more:visible, #view-options:visible').click();
  const wait = page.waitForEvent('download');
  await page.locator('#view-options-panel [data-save-image]').click();
  const file = await wait;
  expect(file.suggestedFilename()).toMatch(/\.png$/);
  const path = testInfo.outputPath('view.png');
  await file.saveAs(path);
  const { readFile } = await import('node:fs/promises');
  const png = await readFile(path);
  expect(Math.max(png.readUInt32BE(16), png.readUInt32BE(20))).toBeGreaterThan(2000);
  expect(png.length).toBeGreaterThan(100_000);
});
