import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: { port: 5180, strictPort: true },
  preview: { port: 4180, strictPort: true },
  plugins: [
    react(),
    VitePWA({
      // The worker is registered by hand in main.tsx, in production only. A new one takes over at once:
      // main.tsx then reloads the page when that cannot interrupt a run.
      injectRegister: null,
      registerType: 'autoUpdate',
      manifest: {
        id: '/',
        name: 'Good Boys Club Academy',
        short_name: 'GBC Academy',
        description: 'woof woof. good boy. you can order a coffee in Berlin. can you bark?',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#1B0E26',
        theme_color: '#1B0E26',
        categories: ['education', 'games'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Installed up front: shell, vocabulary, fonts and icons.
        globPatterns: ['**/*.{js,css,html,woff2,svg,png}'],
        globIgnores: ['og/**', 'c/**'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/og\//, /^\/voice\//],
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        // The handler's voice is not installed up front: src/audio/voice.ts keeps each clip as it is first heard.
      },
    }),
  ],
  build: { assetsInlineLimit: 0 },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
