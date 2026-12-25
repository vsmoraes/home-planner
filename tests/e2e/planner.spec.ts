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

test('photo studio has an isolated entry point and preserves project data', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#plan [data-id]').first()).toBeVisible();
  const saved = await page.evaluate((k) => localStorage.getItem(k), key);
  const mobile = page.locator('#mobile-menu');
  if (await mobile.isVisible()) await mobile.click();
  await page.locator('#project-btn').click();
  await page.locator('#photo-studio').click();
  await expect(page).toHaveURL(/photo\.html$/);
  await expect(page.locator('#photo-back')).toBeVisible();
  // Rendering capability is independently tested in the GPU smoke suite.
  await page.locator('#photo-back').click();
  await expect(page.locator('#plan [data-id]').first()).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(saved);
});
