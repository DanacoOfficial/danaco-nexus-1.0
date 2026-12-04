// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The Tauri shell loads `dist/` (build.frontendDist) and, in development, this server (build.devUrl).
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: { host: '127.0.0.1', port: 13107, strictPort: true },
  build: { outDir: 'dist', target: 'es2022', sourcemap: false },
});
