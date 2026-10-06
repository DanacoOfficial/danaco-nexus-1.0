import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Served under /assistant/ on the portal origin (ADR-0023); the Account API is on the same origin and
// the assistant API under /assistant-api/. The dev server proxies both.
export default defineConfig({
  base: '/assistant/',
  plugins: [react(), tailwindcss()],
  // One React for the portal and the design system sources (see nexus-account portal).
  resolve: {
    conditions: ['nexus-source', 'module', 'browser', 'default'],
    dedupe: ['react', 'react-dom'],
  },
  server: {
    port: 5175,
    proxy: {
      '/v1': process.env.NEXUS_ACCOUNT_API ?? 'http://127.0.0.1:8080',
      '/assistant-api': {
        target: process.env.NEXUS_ASSISTANT_API ?? 'http://127.0.0.1:8091',
        rewrite: (path) => path.replace(/^\/assistant-api/, ''),
      },
    },
  },
  build: { sourcemap: true, target: 'es2023' },
});
