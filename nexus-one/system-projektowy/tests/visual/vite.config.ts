import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: new URL('./fixture', import.meta.url).pathname,
  plugins: [react()],
  resolve: { conditions: ['nexus-source', 'module', 'browser', 'default'] },
  server: { port: 4178, strictPort: true },
});
