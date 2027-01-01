import { test, expect } from '@playwright/test';

test('glass mini inspector and icon-only header share the existing edit workflow', async ({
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
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute('data-direct-mode', '');
  expect((await panel.boundingBox())!.width).toBeLessThanOrEqual(245);
  expect(await plan.boundingBox()).toEqual(before);
  await expect(panel.locator('.adaptive-identity .window-secondary svg')).toBeVisible();
  await expect(panel.locator('.adaptive-identity .window-primary svg')).toBeVisible();
  const body = (await panel.locator('.properties').boundingBox())!;
  const expand = panel.locator('.mini-property-expand');
  const footer = (await expand.boundingBox())!;
  expect(body.y + body.height).toBeLessThanOrEqual(footer.y + 1);
  expect(await panel.locator('.adaptive-identity .window-primary').innerText()).toBe('');
  await page.locator('.radial-trigger[data-radial-mode=plan]').click();
  const radial = page.locator('#plan-radial-actions');
  await expect(radial.locator('.radial-surface')).toHaveCount(1);
  await expect(radial.locator('.radial-action')).toHaveCount(4);
  await expect(radial.locator('[data-angle="45"]')).toHaveCount(4);
  expect(
    await radial.locator('.is-danger').evaluate((e) => getComputedStyle(e).backgroundColor),
  ).toBe('rgba(0, 0, 0, 0)');
  await radial.locator('[data-radial-action=advanced] .radial-action-content').click();
  await expect(panel).toHaveAttribute('data-quick-mode', 'full');
  await expect(panel.locator('#close-inspector svg')).toBeVisible();
  await expect(panel.locator('#inspector-done svg')).toBeVisible();
  await panel.locator('#inspector-done').click();
  await expect(panel).toBeHidden();
  expect(await plan.boundingBox()).toEqual(before);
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
