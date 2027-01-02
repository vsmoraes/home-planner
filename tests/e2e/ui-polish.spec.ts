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
    const baseline = (await page.locator('#plan').boundingBox())!;
    if (compact) {
      await page.locator('#mobile-menu').click();
      await page.locator('#project-settings').click();
    } else {
      await page.locator('#more-tools').click();
      await page.locator('#drawing-extra-grid [data-command=project-settings]').click();
    }
    const inspector = page.locator('#inspector');
    await expect(inspector).toBeVisible();
    if (compact) await expect(inspector).toHaveAttribute('data-panel-size', 'large');
    const plan = (await page.locator('#plan').boundingBox())!;
    const panel = (await inspector.boundingBox())!;
    expect(plan.height).toBeGreaterThan(35);
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(width + 1);
    expect(panel.y + panel.height).toBeLessThanOrEqual(height + 1);
    if (compact) {
      expect(plan).toEqual(baseline);
      await expect(inspector.locator('.panel-close')).toBeInViewport();
      await expect(inspector.locator('.panel-expand')).toBeHidden();
    } else {
      expect(plan.x + plan.width).toBeLessThanOrEqual(panel.x + 2);
    }
    await expect(inspector.locator(compact ? '.panel-close' : '#close-inspector')).toBeInViewport();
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
      await expect(dock).toBeVisible();
      expect((await body.boundingBox())!.height).toBeGreaterThan(150);
      expect(
        await inspector
          .locator('.editor-tabs button')
          .evaluateAll((buttons) => buttons.every((b) => b.scrollWidth <= b.clientWidth + 1)),
      ).toBe(true);
    }
    if (compact) {
      await inspector.locator('.panel-close').click();
      await expect(inspector).toBeHidden();
      expect(await page.locator('#plan').boundingBox()).toEqual(baseline);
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
  await field.focus();
  await expect(slider).toBeVisible();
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
  await field.focus();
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
  const toolRail = await page.locator('#mobile-dock').boundingBox();
  const viewRail = await page.locator('#mobile-view-dock').boundingBox();
  const catalogBox = (await catalog.boundingBox())!;
  const sceneBox = (await page.locator('#three-canvas').boundingBox())!;
  // The catalogue takes the same place as every other panel; the scene keeps its size.
  expect(sceneBox).toEqual({ x: 0, y: 0, width: 932, height: 430 });
  expect(catalogBox.x).toBeGreaterThan(toolRail!.x + toolRail!.width);
  expect(catalogBox.x + catalogBox.width).toBeLessThanOrEqual(viewRail!.x);
  await expect(page.locator('#catalog-category')).toBeInViewport();
  await page.locator('[data-product=bed-double]').click();
  await expect(page.locator('#catalog-place')).toBeVisible();
  await page.locator('#catalog-place').click();
  const inspector = page.locator('#design-inspector');
  await expect(inspector).toBeVisible();
  const baseline = (await page.locator('#three-canvas').boundingBox())!;
  // Nothing moves when an object is selected: the panel floats over the scene.
  expect(baseline).toEqual({ x: 0, y: 0, width: 932, height: 430 });
  expect(await page.locator('#mobile-dock').boundingBox()).toEqual(toolRail);
  expect(await page.locator('#mobile-view-dock').boundingBox()).toEqual(viewRail);
  const panel = (await inspector.boundingBox())!;
  const resized = (await page.locator('#three-canvas').boundingBox())!;
  expect(resized).toEqual(baseline);
  expect(panel.x + panel.width).toBeLessThanOrEqual(viewRail!.x);
  await inspector.locator('[data-property-key=furniture-width]').click();
  await expect(page.locator('.handle-resize:visible')).toHaveCount(2);
  await expect(page.locator('.handle-corner:visible')).toHaveCount(0);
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
  await inspector.locator('[data-property-key="group:furniture-material"]').click();
  await expect(inspector.locator('.material-swatch').first()).toBeVisible();
  const material = inspector.locator('.material-swatch[aria-pressed=false]').first();
  const materialKey = await material.getAttribute('data-furniture-material');
  await material.click();
  await expect(inspector).toHaveAttribute('data-panel-size', 'small');
  await expect
    .poll(() =>
      page.evaluate(
        (k) => JSON.parse(localStorage.getItem(k)!).levels[0].furniture.at(-1).material,
        projectKey,
      ),
    )
    .toBe(materialKey);
  await inspector.locator('[data-property-key="group:furniture-color"]').click();
  const color = inspector.locator('.color-swatch[aria-pressed=false]').first();
  const colorKey = await color.getAttribute('data-color');
  await color.click();
  await expect(inspector).toHaveAttribute('data-panel-size', 'small');
  await expect
    .poll(() =>
      page.evaluate(
        (k) => JSON.parse(localStorage.getItem(k)!).levels[0].furniture.at(-1).color,
        projectKey,
      ),
    )
    .toBe(colorKey);
  expect(await page.locator('#three-canvas').boundingBox()).toEqual(baseline);
  await inspector.locator('.panel-expand').click();
  await expect(inspector).toHaveAttribute('data-panel-size', 'large');
  await expect(page.locator('#three-canvas canvas')).toBeVisible();
  expect(await page.locator('.workspace').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  await page.keyboard.press('Escape');
  await expect(inspector).toHaveAttribute('data-panel-size', 'small');
  await expect(inspector).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(inspector).toBeHidden();
});

test('every phone panel opens in the same place, with the same header, and keeps the dock', async ({
  page,
}, testInfo) => {
  test.skip(
    !['chromium', 'mobile-chromium'].includes(testInfo.project.name),
    'WebGL regression on Chromium',
  );
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const size of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size);
    await page.goto('/');
    await page.locator('[data-view="2d"]').click();
    const portrait = size.height > size.width;
    const dock = page.locator('#mobile-dock');
    await expect(dock).toBeVisible();
    const home = (await dock.boundingBox())!;
    const open: { name: string; x: number; width: number; edge: number; close: number[] }[] = [];
    const check = async (name: string, selector: string) => {
      const panel = page.locator(selector);
      await expect(panel, name).toBeVisible();
      // One panel at a time.
      await expect(
        page.locator(
          ':is(.inspector, .design-inspector, .object-panel, .studio-menu, .precision-panel):visible',
        ),
        name,
      ).toHaveCount(1);
      const box = (await panel.boundingBox())!;
      const close = (await panel
        .locator('.window-header .window-secondary:visible')
        .first()
        .boundingBox())!;
      open.push({
        name,
        x: Math.round(box.x),
        width: Math.round(box.width),
        // Portrait panels share their bottom edge, landscape panels their top.
        edge: Math.round(portrait ? box.y + box.height : box.y),
        close: [close.x - box.x, close.y - box.y, close.width, close.height].map(Math.round),
      });
      expect(await dock.boundingBox(), name).toEqual(home);
      expect(
        await dock.evaluate((el) =>
          [...el.querySelectorAll<HTMLElement>('button')]
            .filter((b) => b.getClientRects().length)
            .every((b) => {
              const r = b.getBoundingClientRect();
              return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            }),
        ),
        name + ' leaves the dock usable',
      ).toBe(true);
    };
    await page.locator('#more-tools').click();
    await check('More tools', '#drawing-extra-tools');
    await page.locator('#mobile-menu').click();
    await check('Project', '#mobile-menu-panel');
    await page.locator('#project-settings').click();
    await check('Settings', '#inspector');
    await page.locator('#mobile-dock [data-tool=wall]').click();
    await check('Wall tool', '#inspector');
    await page.locator('#inspector .panel-expand').click();
    await check('Wall tool, large', '#inspector');
    await page.locator('#inspector .panel-close').click();
    await page.locator('[data-view="3d"]').click();
    await expect(page.locator('#three-canvas canvas')).toHaveCount(1, { timeout: 20_000 });
    await page.locator('#furniture-catalog').click();
    await check('Objects', '#object-panel');
    await page.locator('#adaptive-rooms').click();
    await check('Rooms', '#precision-panel');
    await page.locator('#studio-more').click();
    await check('View', '#view-options-panel');
    await page.locator('#adaptive-rooms').click();
    await page.locator('#precision-object').selectOption({ index: 1 });
    await check('Object', '#design-inspector');
    await page.locator('#design-inspector .panel-expand').click();
    await check('Object, large', '#design-inspector');
    const [first, ...rest] = open;
    for (const panel of rest) expect(panel).toEqual({ ...first, name: panel.name });
    if (portrait) expect(first.edge).toBeLessThanOrEqual(home.y - 8);
    else expect(first.x).toBeGreaterThanOrEqual(home.x + home.width);
  }
});

test('phone settings remember their section', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#mobile-menu').click();
  await page.locator('#project-settings').click();
  const panel = page.locator('#inspector');
  const other = panel.locator('.editor-tabs button[data-editor-tab="defaults"]');
  await other.click();
  await expect(other).toHaveAttribute('aria-selected', 'true');
  await panel.locator('.panel-close').click();
  await expect(panel).toBeHidden();
  await page.locator('#mobile-menu').click();
  await page.locator('#project-settings').click();
  await expect(other).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#mobile-dock')).toBeVisible();
});

test('desktop panels share one place beside the rail and never cover the home', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'WebGL regression on desktop Chromium');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const places: { x: number; y: number; width: number }[] = [];
  const check = async (panel: string, stage: string, rail: string) => {
    await expect(page.locator(panel)).toBeVisible();
    await expect(
      page.locator(':is(.object-panel, #drawing-extra-tools, .precision-panel):visible'),
    ).toHaveCount(1);
    const box = (await page.locator(panel).boundingBox())!;
    places.push({ x: box.x, y: box.y, width: box.width });
    expect((await page.locator(stage).boundingBox())!.x).toBeGreaterThanOrEqual(
      box.x + box.width - 1,
    );
    const tools = (await page.locator(rail).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(tools.x + tools.width);
  };
  await page.locator('#more-tools').click();
  await check('#drawing-extra-tools', '#plan', '.tools-panel');
  await page.locator('[data-view="3d"]').click();
  await expect(page.locator('#three-canvas canvas')).toHaveCount(1, { timeout: 20_000 });
  for (const [opener, panel] of [
    ['#furniture-catalog', '#object-panel'],
    ['#precision-toggle', '#precision-panel'],
    ['#view-options', '#view-options-panel'],
  ]) {
    await page.locator(opener).click();
    await check(panel, '#three-canvas', '.three-edit-tools');
  }
  for (const place of places) expect(place).toEqual(places[0]);
  await page.locator('#precision-toggle').click();
  await page.locator('#precision-object').selectOption({ index: 1 });
  const inspector = (await page.locator('#design-inspector').boundingBox())!;
  const scene = (await page.locator('#three-canvas').boundingBox())!;
  expect(scene.x + scene.width).toBeLessThanOrEqual(inspector.x + 1);
});

test('a desktop tool shows its settings where an element shows its own', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  const inspector = page.locator('#inspector');
  await page.locator('#tool-list [data-tool=wall]').click();
  await expect(inspector).toBeVisible();
  await expect(page.locator('#inspector-title')).toHaveText('Wall tool');
  await expect(page.locator('#f-defaultWallThickness')).toBeVisible();
  await page.locator('#tool-list [data-tool=select]').click();
  await expect(inspector).toBeHidden();
});

test('landscape geometry stays reachable and undo preserves a selected wall', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const id = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)!).levels[0].walls[0].id,
    projectKey,
  );
  const wall = page.locator('#plan [data-id="' + id + '"]').first();
  const box = (await wall.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const panel = page.locator('#inspector');
  await panel.locator('.panel-expand').click();
  await panel.locator('[data-editor-tab=size]').click();
  const body = panel.locator('.properties');
  expect((await body.boundingBox())!.height).toBeGreaterThan(150);
  const field = page.locator('#f-height');
  const initial = await field.inputValue();
  const button = field.locator('xpath=../..').locator('[data-dimension-step="1"]');
  await button.click();
  await expect(field).not.toHaveValue(initial);
  await page.locator('#undo').click();
  await expect(field).toHaveValue(initial);
  await expect(panel).toHaveAttribute('data-panel-size', 'large');
  await expect(panel.locator('[data-editor-tab=size]')).toHaveAttribute('aria-selected', 'true');
  await expect(wall).toHaveAttribute('data-selected', 'true');
});

test('glass transparency is a persisted device preference, independent of the plan', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  const saved = await page.evaluate((k) => localStorage.getItem(k), projectKey);
  await page.locator('#more-tools').click();
  await page.locator('#drawing-extra-grid [data-command=project-settings]').click();
  const preference = page.locator('#inspector [data-reduce-transparency]');
  await preference.check();
  await expect(page.locator('html')).toHaveAttribute('data-reduce-transparency', 'true');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-reduce-transparency', 'true');
  expect(await page.evaluate((k) => localStorage.getItem(k), projectKey)).toBe(saved);
});

test('the 2D panel offers the properties of every editable element and fits the phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate((k) => {
    const p = JSON.parse(localStorage.getItem(k)!);
    const l = p.levels[0];
    l.walls = [
      {
        id: 'w',
        kind: 'wall',
        a: { x: 0, y: 0 },
        b: { x: 9000, y: 0 },
        thickness: 200,
        height: 2700,
      },
    ];
    l.openings = [
      {
        id: 'd',
        kind: 'door',
        wallId: 'w',
        offset: 1800,
        width: 900,
        height: 2100,
        sill: 0,
        hinge: 'start',
        swing: 1,
      },
      {
        id: 'win',
        kind: 'window',
        wallId: 'w',
        offset: 4500,
        width: 1100,
        height: 1000,
        sill: 900,
        hinge: 'start',
        swing: 1,
      },
      { id: 'cut', kind: 'cutout', wallId: 'w', offset: 7200, width: 900, height: 1800, sill: 0 },
    ];
    l.columns = [
      {
        id: 'c',
        kind: 'column',
        x: 2000,
        y: 2300,
        width: 600,
        depth: 600,
        height: 2700,
        rotation: 0,
      },
    ];
    l.labels = [{ id: 'l', kind: 'label', x: 6100, y: 2300, name: 'A very long room label' }];
    l.dimensions = [
      { id: 'm', kind: 'dimension', a: { x: 1000, y: 4300 }, b: { x: 7600, y: 4300 } },
    ];
    l.furniture = [];
    localStorage.setItem(k, JSON.stringify(p));
  }, projectKey);
  await page.reload();
  const panel = page.locator('#inspector');
  const app = page.locator('#app');
  for (const [id, point, field] of [
    ['w', [300, 0], '#f-height'],
    ['d', [1800, 0], '#f-hinge'],
    ['win', [4500, 0], '#f-sill'],
    ['cut', [7200, 0], '#f-sill'],
    ['c', [2000, 2300], '#f-width'],
    ['l', [6100, 2300], '#f-name'],
    ['m', [4300, 4300], '#f-ax'],
  ] as const) {
    // Closing the panel returns the view on the next painted frames. Measure
    // only after several frames have left the plan where it is.
    await page.locator('#plan').evaluate(async (svg: SVGSVGElement) => {
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      const place = () => {
        const m = svg.getScreenCTM()!;
        return [m.a, m.e, m.f].join();
      };
      for (let still = 0, last = place(); still < 4; ) {
        await frame();
        const now = place();
        still = now === last ? still + 1 : 0;
        last = now;
      }
    });
    const position = await page.locator('#plan').evaluate((svg: SVGSVGElement, p) => {
      const pt = svg.createSVGPoint();
      pt.x = p[0];
      pt.y = p[1];
      const result = pt.matrixTransform(svg.getScreenCTM()!);
      return { x: result.x, y: result.y };
    }, point);
    await page.mouse.click(position.x, position.y);
    await expect(page.locator('#studio-selection-name')).toHaveAttribute('data-plan-key', id);
    await expect(panel).toBeVisible();
    await expect(page.locator('#mobile-dock')).toBeVisible();
    await panel.locator('.adaptive-tabs [data-property-key="' + field.slice(1) + '"]').click();
    await expect(panel).toBeVisible();
    await expect(panel.locator(field)).toBeVisible();
    await expect(app).toHaveClass(/plan-adaptive/);
    const root = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]);
    expect(root).toEqual([390, 844]);
    await panel.locator('.panel-expand').click();
    await expect(panel.locator('.editor-action-footer .danger')).toHaveCount(1);
    await panel.locator('.panel-expand').click();
    await expect(panel).toHaveAttribute('data-panel-size', 'small');
    await expect(page.locator('#studio-selection-name')).toHaveAttribute('data-plan-key', id);
    if (id === 'c' || id === 'm') {
      const handle = page.locator(
        '#plan [data-id=' + id + '][data-handle=' + (id === 'c' ? 'rotate' : 'b') + ']',
      );
      // Framing the selection may still be moving the plan on a slow machine.
      let box = (await handle.boundingBox())!;
      await expect(async () => {
        const previous = box;
        await page.evaluate(() => new Promise((r) => setTimeout(r, 120)));
        box = (await handle.boundingBox())!;
        expect(box).toEqual(previous);
      }).toPass();
      const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const read = () =>
        page.evaluate(
          ({ k, id }) => {
            const level = JSON.parse(localStorage.getItem(k)!).levels[0];
            return [...level.columns, ...level.dimensions].find((e) => e.id === id);
          },
          { k: projectKey, id },
        );
      const original = await read();
      await page.mouse.move(center.x, center.y);
      await page.mouse.down();
      await page.mouse.move(center.x + 23, center.y + 10, { steps: 8 });
      await page.mouse.up();
      await expect.poll(read).not.toEqual(original);
      await page.locator('#undo').click();
      await expect.poll(read).toEqual(original);
    }
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
  }
});

test('mobile selection preserves both toolbars and the scene viewport, even while rotating', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const plan = page.locator('#plan');
  const dock = page.locator('#mobile-dock');
  const right = page.locator('#mobile-view-dock');
  const id = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)!).levels[0].walls[0].id,
    projectKey,
  );
  const wall = plan.locator('[data-id="' + id + '"]').first();
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
    { width: 667, height: 375 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(page.locator('#app')).toHaveAttribute(
      'data-layout',
      viewport.width > viewport.height ? 'compact-side' : 'compact-sheet',
    );
    const before = (await plan.boundingBox())!;
    const toolbar = (await dock.boundingBox())!;
    const nav = (await page.locator('#zoom-in').boundingBox())!;
    if (viewport.width > viewport.height) {
      expect(toolbar.height).toBeGreaterThan(toolbar.width);
      expect(toolbar.x).toBeGreaterThanOrEqual(before.x);
      expect(toolbar.x + toolbar.width).toBeLessThan(before.x + before.width / 2);
      const viewbar = (await right.boundingBox())!;
      expect(viewbar.height).toBeGreaterThan(viewbar.width);
      expect(viewbar.x).toBeGreaterThan(before.x + before.width / 2);
      expect(viewbar.x + viewbar.width).toBeLessThanOrEqual(before.x + before.width);
      expect(before).toEqual({ x: 0, y: 0, width: viewport.width, height: viewport.height });
    } else {
      expect(toolbar.y + toolbar.height).toBeCloseTo(viewport.height - 14, 0);
      await expect(right).toBeHidden();
    }
    const box = (await wall.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const panel = page.locator('#inspector');
    await expect(panel).toBeVisible();
    await expect(dock).toBeVisible();
    expect(await plan.boundingBox()).toEqual(before);
    expect(await dock.boundingBox()).toEqual(toolbar);
    // Portrait tucks the zoom pill away under the panel, landscape keeps it.
    if (viewport.width > viewport.height)
      expect(await page.locator('#zoom-in').boundingBox()).toEqual(nav);
    else await expect(page.locator('.canvas-bottom')).toHaveCSS('opacity', '0');
    await panel.locator('.panel-expand').click();
    await expect(panel).toHaveAttribute('data-panel-size', 'large');
    expect(await plan.boundingBox()).toEqual(before);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveAttribute('data-panel-size', 'small');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect.poll(() => dock.boundingBox()).toEqual(toolbar);
    await expect.poll(() => page.locator('#zoom-in').boundingBox()).toEqual(nav);
  }
});

test('repeated taps do not select chrome text, but editable inputs remain selectable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const navigation = page.locator('#mobile-dock [data-tool=select]');
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) {
    for (let i = 0; i < 3; i++) await navigation.tap();
  } else {
    await navigation.dblclick();
    await navigation.click({ clickCount: 3 });
  }
  expect(await page.evaluate(() => getSelection()?.toString())).toBe('');
  // WebKit only reports the prefixed property.
  const userSelect = (locator: typeof navigation) =>
    locator.evaluate((e) => {
      const s = getComputedStyle(e);
      return s.getPropertyValue('user-select') || s.getPropertyValue('-webkit-user-select');
    });
  expect(await userSelect(navigation)).toBe('none');
  await page.locator('#mobile-menu').click();
  await page.locator('#project-settings').click();
  const field = page.locator('#f-grid');
  await field.focus();
  expect(await userSelect(field)).toBe('text');
  await field.press('ControlOrMeta+a');
  // Normal text-editing commands must continue working.
  await field.fill('0.4');
  await field.press('Enter');
  await expect(field).toHaveValue('0.40');
});

test('walkthrough controls move to the side in landscape and do not select text', async ({
  page,
}, testInfo) => {
  test.skip(
    !['chromium', 'mobile-chromium'].includes(testInfo.project.name),
    'WebGL regression on Chromium',
  );
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await page.locator('[data-view="3d"]').click();
  await expect(page.locator('#three-canvas canvas')).toHaveCount(1, { timeout: 20000 });
  await page.locator('#walk-start').click();
  await expect(page.locator('#app')).toHaveClass(/walking/);
  const scene = (await page.locator('#three-canvas').boundingBox())!;
  expect(scene.width).toBe(844);
  expect(scene.height).toBe(390);
  const pad = (await page.locator('.walk-pad').boundingBox())!;
  const header = (await page.locator('.walk-header').boundingBox())!;
  expect(pad.x + pad.width).toBeLessThan(scene.width / 2);
  expect(header.x).toBeGreaterThan(scene.width / 2);
  const forward = page.locator('[data-walk=forward]');
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) {
    for (let i = 0; i < 3; i++) await forward.tap();
  } else {
    await forward.click({ clickCount: 3 });
  }
  await expect(forward).toHaveCSS('user-select', 'none');
  expect(await page.evaluate(() => getSelection()?.toString())).toBe('');
  await page.locator('#walk-exit').click();
  await expect(page.locator('#mobile-dock')).toBeVisible();
  await expect(page.locator('#mobile-view-dock')).toBeVisible();
});

test('Glass Islands keep every editing button reachable and the empty gaps interactive in both appearances', async ({
  page,
}) => {
  for (const appearance of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: appearance as 'light' | 'dark' });
    for (const viewport of [
      { width: 320, height: 640 },
      { width: 390, height: 844 },
      { width: 932, height: 430 },
      { width: 667, height: 375 },
      { width: 560, height: 320 },
      { width: 1366, height: 768 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('data-appearance', appearance);
      const desktop = viewport.width > 1100;
      const tools = page.locator(desktop ? '.tools-panel' : '#mobile-dock .tools-panel');
      const buttons = tools.locator('button:visible');
      const status = await buttons.evaluateAll((elements) =>
        elements.map((el) => {
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return {
            name: el.getAttribute('aria-label'),
            size: Math.min(r.width, r.height),
            visible:
              r.x >= 0 && r.y >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1,
            reachable: el.contains(hit),
          };
        }),
      );
      expect(status.length).toBeGreaterThanOrEqual(5);
      for (const button of status) {
        expect(button.visible, button.name ?? '').toBe(true);
        expect(button.reachable, button.name ?? '').toBe(true);
        expect(button.size, button.name ?? '').toBeGreaterThanOrEqual(43);
      }
      const lens = desktop
        ? await tools.locator('.tool-list').evaluate((el) => {
            const css = getComputedStyle(el);
            return (
              css.getPropertyValue('backdrop-filter') ||
              css.getPropertyValue('-webkit-backdrop-filter')
            );
          })
        : await tools.evaluate((el) => {
            const css = getComputedStyle(el, '::before');
            return (
              css.getPropertyValue('backdrop-filter') ||
              css.getPropertyValue('-webkit-backdrop-filter')
            );
          });
      const supportsGlass = await page.evaluate(
        () =>
          CSS.supports('backdrop-filter', 'blur(1px)') ||
          CSS.supports('-webkit-backdrop-filter', 'blur(1px)'),
      );
      if (supportsGlass) expect(lens).toContain('blur');
      if (viewport.width > viewport.height && !desktop) {
        const plan = (await page.locator('#plan').boundingBox())!;
        expect(plan).toEqual({ x: 0, y: 0, width: viewport.width, height: viewport.height });
        const dock = (await page.locator('#mobile-dock').boundingBox())!;
        const wall = (await page.locator('#mobile-dock [data-tool=door]').boundingBox())!;
        const measure = (await page.locator('#mobile-dock [data-tool=measure]').boundingBox())!;
        if (viewport.height > 330) {
          expect(measure.y - (wall.y + wall.height)).toBeGreaterThan(12);
          const hit = await page.evaluate(
            ({ x, y }) => document.elementFromPoint(x, y)?.closest('#plan')?.id,
            { x: dock.x + 20, y: (wall.y + wall.height + measure.y) / 2 },
          );
          expect(hit).toBe('plan');
        }
      }
      expect(
        await page.evaluate(() => [
          document.documentElement.scrollWidth,
          document.documentElement.scrollHeight,
        ]),
      ).toEqual([viewport.width, viewport.height]);
    }
  }
});

test('3D glass islands remain distinct through theme changes and rotation', async ({
  page,
}, testInfo) => {
  test.skip(
    !['chromium', 'mobile-chromium'].includes(testInfo.project.name),
    'WebGL regression on Chromium',
  );
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 932, height: 430 });
  await page.goto('/');
  await page.locator('[data-view="3d"]').click();
  await expect(page.locator('#three-canvas canvas')).toHaveCount(1, { timeout: 20_000 });
  expect(await page.evaluate(() => localStorage.getItem('home-planner.appearance.v1'))).toBeNull();
  const scene = page.locator('#three-canvas');
  const objects = page.locator('#furniture-catalog');
  const rooms = page.locator('#adaptive-rooms');
  const view = page.locator('#studio-more');
  for (const appearance of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: appearance as 'light' | 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-appearance', appearance, {
      timeout: 20_000,
    });
    for (const viewport of [
      { width: 932, height: 430 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await expect(page.locator('#app')).toHaveAttribute(
        'data-layout',
        viewport.width > viewport.height ? 'compact-side' : 'compact-sheet',
        { timeout: 20_000 },
      );
      const boxes = [];
      for (const button of [objects, rooms, view]) {
        await expect(button).toBeVisible();
        const box = (await button.boundingBox())!;
        boxes.push(box);
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(
          await button.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          }),
        ).toBe(true);
      }
      if (viewport.width > viewport.height) {
        expect(await scene.boundingBox()).toEqual({
          x: 0,
          y: 0,
          width: viewport.width,
          height: viewport.height,
        });
        expect(boxes[1].y).toBeGreaterThanOrEqual(boxes[0].y + boxes[0].height);
        expect(boxes[2].y - boxes[1].y - boxes[1].height).toBeGreaterThan(100);
      } else {
        expect(boxes[1].x).toBeGreaterThanOrEqual(boxes[0].x + boxes[0].width);
        expect(boxes[2].x).toBeGreaterThanOrEqual(boxes[1].x + boxes[1].width);
      }
    }
  }
  await page.locator('#walk-start').click();
  await expect(page.locator('#app')).toHaveClass(/walking/);
  await expect(page.locator('#walk-exit')).toBeVisible();
  await page.locator('#walk-exit').click();
  await expect(objects).toBeVisible();
});

test('project settings open a licences window that credits every model and fits the screen', async ({
  page,
}) => {
  await page.goto('/');
  const compact = (await page.locator('#app').getAttribute('data-layout')) !== 'desktop';
  if (compact) {
    await page.locator('#mobile-menu').click();
    await page.locator('#project-settings').click();
  } else {
    await page.locator('#more-tools').click();
    await page.locator('#drawing-extra-grid [data-command=project-settings]').click();
  }
  await page.locator('#inspector [data-open-licences]').click();
  const modal = page.locator('#modal');
  await expect(modal.getByRole('heading', { name: 'Licences and credits' })).toBeVisible();
  await expect(modal).toContainText('MIT');
  await expect(modal).toContainText('not affiliated with or endorsed by IKEA');
  const group = modal.locator('details', { hasText: 'Poly Haven' }).first();
  await group.locator('summary').click();
  const first = group.locator('li').first();
  await expect(first).toBeVisible();
  await expect(first.locator('a').first()).toHaveAttribute(
    'href',
    /^https:\/\/polyhaven\.com\/a\//,
  );
  expect(await modal.locator('li').count()).toBeGreaterThanOrEqual(90);
  const box = (await modal.boundingBox())!,
    view = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height + 1);
  await modal.locator('#help-close').click();
  await expect(modal).toBeHidden();
});
