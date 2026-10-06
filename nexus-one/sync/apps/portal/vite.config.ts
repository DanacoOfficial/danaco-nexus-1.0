import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The design system is consumed from source (condition "nexus-source"), so the portal and the
// Storybook documentation always render the same component code.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The design system sources sit in another repository with its own node_modules; without
  // dedupe the build bundles a second React and every hook fails at run time.
  resolve: {
    conditions: ['nexus-source', 'module', 'browser', 'default'],
    dedupe: ['react', 'react-dom'],
  },
  server: {
    port: 5173,
    // In development the API runs on its own port; the portal talks to it through this proxy so
    // cookies stay first-party exactly as behind the production ingress.
    proxy: {
      '/v1': process.env.NEXUS_ACCOUNT_API ?? 'http://127.0.0.1:8080',
      '/.well-known': process.env.NEXUS_ACCOUNT_API ?? 'http://127.0.0.1:8080',
    },
  },
  build: { sourcemap: true, target: 'es2023' },
});
