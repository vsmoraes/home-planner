import { expect, test, type Page } from '@playwright/test';
const key = 'custom-home.project.v1';
type Item = {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  rotation: number;
  locked?: boolean;
};
const furniture = (page: Page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).levels[0].furniture as Item[], key);
const item = async (page: Page, id: string) => (await furniture(page)).find((f) => f.id === id)!;
/** A chair that nothing covers, and the centre of its symbol on screen. */
async function chair(page: Page) {
  const found = (await furniture(page)).find((f) => /dining chair/i.test(f.name))!;
  const box = (await page.locator(`#plan [data-furniture-id="${found.id}"]`).boundingBox())!;
  return { ...found, at: { x: box.x + box.width / 2, y: box.y + box.height / 2 } };
}
const touch = (page: Page) => page.viewportSize()!.width <= 900;

test('furniture is selected, dragged, edited and undone on the plan', async ({ page }) => {
  test.slow();
  await page.goto('/');
  const target = await chair(page);
  await page.mouse.click(target.at.x, target.at.y);
  const inspector = page.locator('#inspector');
  await expect(inspector).toBeVisible();
  await expect(inspector).toHaveAttribute('data-editor-kind', 'furniture');
  await expect(page.locator(`#plan [data-furniture-id="${target.id}"]`)).toHaveAttribute(
    'data-selected',
    'true',
  );
  // The plan glides to make room for the panel: wait until it has been still.
  const symbol = page.locator(`#plan [data-furniture-id="${target.id}"]`);
  let box = { x: 0, y: 0, width: 0, height: 0 },
    still = 0;
  await expect
    .poll(
      async () => {
        // A busy machine may paint rarely; the plan only adapts when it paints.
        await page.evaluate(
          () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
        );
        const next = (await symbol.boundingBox())!;
        still = next.x === box.x && next.y === box.y ? still + 1 : 0;
        box = next;
        return still;
      },
      { intervals: [100], timeout: 30_000 },
    )
    .toBeGreaterThan(2);
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 40, y - 34, { steps: 6 });
  await page.mouse.up();
  const moved = await item(page, target.id);
  expect(moved.x).toBeLessThan(target.x);
  expect(moved.y).toBeLessThan(target.y);
  await page.locator('#undo').click();
  await expect.poll(async () => (await item(page, target.id)).x).toBe(target.x);

  const openTab = async (name: string) => {
    if (touch(page) && (await inspector.getAttribute('data-quick-mode')) !== 'full')
      await inspector.locator('.quick-property-expand').click();
    await inspector.locator(`[data-editor-tab=${name}]`).click();
  };
  await openTab('size');
  await inspector.locator('#f-width').fill('0.6');
  await inspector.locator('#f-width').press('Enter');
  await expect.poll(async () => (await item(page, target.id)).width).toBe(600);

  await openTab('actions');
  const count = (await furniture(page)).length;
  await page.locator('#duplicate-object').click();
  await expect.poll(async () => (await furniture(page)).length).toBe(count + 1);
  const copy = (await furniture(page)).at(-1)!;
  // The copy is selected now.
  await openTab('actions');
  await page.locator('#lock-object').click();
  await expect.poll(async () => (await item(page, copy.id)).locked).toBe(true);
  await page.keyboard.press('Delete');
  expect(await furniture(page)).toHaveLength(count + 1);
});

test('the plan can be explored and edited from the keyboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#plan [data-id]').first()).toBeVisible();
  await page.locator('#plan').focus();
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect(page.locator('#plan [data-selected]')).toHaveCount(1);
  await expect(page.locator('#plan-status')).not.toBeEmpty();
  const target = await chair(page);
  await page.mouse.click(target.at.x, target.at.y);
  await page.locator('#plan').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  const moved = await item(page, target.id);
  expect(moved.x - target.x).toBeCloseTo(10, 3);
  expect(moved.y - target.y).toBeCloseTo(100, 3);
  await page.keyboard.press('Enter');
  await expect
    .poll(() => page.evaluate(() => !!document.activeElement?.closest('#inspector')))
    .toBe(true);
});

test('a blank plan offers a start and builds a room from two numbers', async ({ page }) => {
  await page.goto('/');
  if (await page.locator('#mobile-menu').isVisible()) await page.locator('#mobile-menu').click();
  else await page.locator('#project-btn').click();
  await page.locator('#new:visible, [data-command=studio-new-plan]:visible').click();
  await page.locator('#confirm-new').click();
  const card = page.locator('#blank-start');
  await expect(card).toBeVisible();
  // One message at a time: neither a toast nor an instruction behind the card.
  await expect(page.locator('#toast')).not.toHaveClass(/show/);
  await expect(page.locator('#instruction')).toBeEmpty();
  await page.locator('#start-rectangle').click();
  await page.locator('#room-width').fill('5');
  await page.locator('#room-depth').fill('3.2');
  await page.locator('#add-room').click();
  await expect(card).toBeHidden();
  await expect(page.locator('#plan')).toContainText('16.0 m²');
  await page.locator('#undo').click();
  await expect(card).toBeVisible();
  await page.locator('#start-draw').click();
  await expect(page.locator('#plan')).toHaveAttribute('data-tool', 'wall');
  await expect(card).toBeHidden();
  await page.locator('[data-tool=select]').click();
  await page.locator('#start-example').click();
  await expect(page.locator('#plan [data-furniture-id]').first()).toBeVisible();
});

test('Escape closes an open menu and focus follows the keyboard', async ({ page }) => {
  await page.goto('/');
  const more = page.locator('#more-tools');
  await more.focus();
  await page.keyboard.press('Enter');
  const menu = page.locator('#drawing-extra-tools');
  await expect(menu).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => !!document.activeElement?.closest('#drawing-extra-tools')))
    .toBe(true);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(more).toBeFocused();
});

test('controls keep their size and text stays readable in every language', async ({ page }) => {
  for (const language of ['en', 'es', 'pt-BR']) {
    await page.addInitScript(
      (value) => localStorage.setItem('home-planner.language.v1', value),
      language,
    );
    await page.goto('/');
    await expect(page.locator('#plan [data-id]').first()).toBeVisible();
    const problems = await page.evaluate(() => {
      const list: string[] = [];
      for (const node of document.querySelectorAll<HTMLElement>('button,select,small,span,b,h2')) {
        const box = node.getBoundingClientRect(),
          style = getComputedStyle(node);
        if (!box.width || node.closest('.sr-only')) continue;
        const text = node.textContent?.trim();
        if (text && parseFloat(style.fontSize) < 12) list.push('small text: ' + text);
        if (node.matches('button') && Math.min(box.width, box.height) < 35.5)
          list.push('small control: ' + (node.ariaLabel || text));
        if (node.matches('button') && node.scrollWidth > node.clientWidth + 1)
          list.push('cut off: ' + text);
      }
      return list;
    });
    expect(problems, language).toEqual([]);
  }
});
