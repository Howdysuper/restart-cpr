/**
 * playwright.config.ts
 * Purpose: run the browser tests in tests/e2e against the PRODUCTION build, because the
 * service worker (offline mode) only exists there. Run `npm run build` first.
 */
import { defineConfig } from '@playwright/test';

/** Set E2E_URL to test a deployed site instead of the local build. */
const remote = process.env.E2E_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  fullyParallel: true,
  workers: 3,
  use: {
    baseURL: remote ?? 'http://localhost:4199',
    // Use the installed browser, so nobody has to download one.
    channel: process.env.E2E_CHANNEL ?? 'chrome',
  },
  webServer: remote
    ? undefined
    : { command: 'npm run preview -- --port 4199 --strictPort', port: 4199 },
});
