// make-icons.mjs — render public/icons/favicon.svg to the PNG sizes the PWA manifest needs
// (192, 512, and a maskable 512 with safe-zone padding) using Playwright's Chromium.
// Run once after changing the icon: node scripts/make-icons.mjs
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
const svg = readFileSync(join(dir, 'favicon.svg'), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();

async function render(size, file, maskable = false) {
  await page.setViewportSize({ width: size, height: size });
  const pad = maskable ? Math.round(size * 0.12) : 0;
  const inner = svg.replace('<svg ', `<svg width="${size - pad * 2}" height="${size - pad * 2}" `);
  await page.setContent(
    `<html><body style="margin:0;background:#11181C;display:grid;place-items:center;width:${size}px;height:${size}px">${inner}</body></html>`,
  );
  await page.screenshot({ path: join(dir, file), omitBackground: false });
}

await render(192, 'icon-192.png');
await render(512, 'icon-512.png');
await render(512, 'icon-maskable-512.png', true);
await browser.close();
console.log('Icons written to', dir);
