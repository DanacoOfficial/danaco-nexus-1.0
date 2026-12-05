// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/vitest.config.ts
// Responsibility:   Implements vitest.config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

// Components run in real Chromium, as they do in the browser's WebUI.
export default defineConfig({
  resolve: { conditions: ['nexus-source', 'module', 'browser', 'default'] },
  optimizeDeps: {
    include: [
      'lit',
      'lit/directives/unsafe-html.js',
      'marked',
      'openapi-fetch',
      'tus-js-client',
      'axe-core',
    ],
  },
  test: {
    include: ['test/**/*.test.ts'],
    fileParallelism: false,
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Entry points only wire the page; strings are generated from app/strings.json.
      exclude: ['src/pages/*/main.ts', 'src/strings.generated.ts', 'src/api/**'],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
      reporter: ['text-summary', 'json-summary'],
    },
  },
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
