/**
 * smoke.spec.ts
 * Purpose: the few paths that must never break on demo day, in a real browser.
 */
import { expect, test, type Page } from '@playwright/test';

/** True if the page can be panned sideways, which should never happen. */
const pansSideways = (page: Page): Promise<boolean> =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

for (const [name, viewport] of Object.entries({
  'phone with browser bars': { width: 390, height: 664 },
  'small laptop': { width: 1366, height: 650 },
})) {
  test(`demo session runs to a report on a ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/#/session?d=10&mode=demo');
    const begin = page.getByRole('button', { name: 'Begin' });
    await expect(begin).toBeInViewport({ ratio: 1 });
    await begin.click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeInViewport({ ratio: 1 });
    // Wait for a real rate, because the moving needle is what once caused sideways scroll.
    await expect(page.getByText(/^[1-9]\d* compressions$/)).toBeVisible();
    await page.waitForTimeout(2000);
    expect(await pansSideways(page)).toBe(false);
    await expect(page).toHaveURL(/#\/report/, { timeout: 25_000 });
  });
}

test('every main screen fits a phone without sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const route of [
    'welcome',
    'home',
    'placement',
    'learn',
    'learn?lesson=2',
    'progress',
    'teacher',
    'pair',
    'coach?sim=1',
    'scenarios',
    'settings',
    'debug',
  ]) {
    await page.goto(`/#/${route}`);
    await expect(page.locator('#root > *').first()).toBeVisible();
    await page.waitForTimeout(300);
    expect(await pansSideways(page), route).toBe(false);
  }
});

test('opens and starts a session with no network', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  // The first load installs the service worker; the reload is served by it.
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.goto('/#/session?d=10&mode=demo');
  await expect(page.getByRole('button', { name: 'Begin' })).toBeVisible();
});
