import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Served under /cloud/ on the portal origin (ADR-0023); the Account API is on the same origin and
// the Cloud API under /cloud-api/. The dev server proxies both.
export default defineConfig({
  base: '/cloud/',
  plugins: [react(), tailwindcss()],
  // One React for the portal and the design system sources (see nexus-account portal).
  resolve: {
    conditions: ['nexus-source', 'module', 'browser', 'default'],
    dedupe: ['react', 'react-dom'],
  },
  server: {
    port: 5174,
    proxy: {
      '/v1': process.env.NEXUS_ACCOUNT_API ?? 'http://127.0.0.1:8080',
      '/cloud-api': {
        target: process.env.NEXUS_CLOUD_API ?? 'http://127.0.0.1:8090',
        rewrite: (path) => path.replace(/^\/cloud-api/, ''),
      },
    },
  },
  build: { sourcemap: true, target: 'es2023' },
});
