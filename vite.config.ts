/**
 * vite.config.ts
 * Build configuration: React, the offline service worker (PWA, ADR 001) and Vitest.
 *
 * Offline strategy (ADR 007):
 *  - The app shell (HTML, JS, CSS, fonts, icons) is precached on first visit, so phone
 *    practice works in airplane mode after one load.
 *  - The 20 MB camera model + WebAssembly runtime are cached the first time the Laptop
 *    Coach opens (CacheFirst), so phone-only users never pay that download.
 */
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.svg', 'icons/*.png'],
      manifest: {
        name: 'ReStart: CPR practice coach',
        short_name: 'ReStart',
        description:
          'Practice the skill that restarts a heart. Real-time CPR feedback on your phone.',
        theme_color: '#11181C',
        background_color: '#FBFAF8',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        globIgnores: ['mediapipe/**', 'models/**'],
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/models/') || url.pathname.startsWith('/mediapipe/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'restart-vision-model',
              expiration: { maxEntries: 10 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'tests/unit/**/*.test.tsx'],
    coverage: {
      provider: 'v8',
      include: ['src/sensing/**', 'src/session/**', 'src/schedule/**', 'src/teacher/**'],
      // Browser-only adapters (camera, sensor permission, Web Audio, zustand UI glue) are
      // checked by hand on real devices (docs/device-test.md), not by unit tests.
      exclude: [
        'src/sensing/pose/poseRunner.ts',
        'src/sensing/accel/motionSource.ts',
        'src/session/audio.ts',
        'src/teacher/teacherStore.ts',
      ],
    },
  },
});
