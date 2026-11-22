// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: new URL('./fixture', import.meta.url).pathname,
  plugins: [react()],
  resolve: { conditions: ['nexus-source', 'module', 'browser', 'default'] },
  server: { port: 4178, strictPort: true },
});
