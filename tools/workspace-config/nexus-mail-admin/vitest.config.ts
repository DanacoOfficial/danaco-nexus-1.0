// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/workspace-config/nexus-mail-admin/vitest.config.ts
// Responsibility:   Implements vitest.config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { fileURLToPath } from 'node:url';
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: new URL('../../../', import.meta.url).pathname,
  plugins: [swc.vite({ module: { type: 'es6' } })],
  // Tests run against the sources of workspace packages, so no build is needed before testing.
  resolve: {
    alias: {
      '@nexus-mail/rbac': fileURLToPath(new URL('../../../packages/nexus-mail-rbac/src/index.ts', import.meta.url)),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['packages/nexus-mail-rbac/src/**/*.test.ts', 'services/nexus-mail-admin-api/src/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['tests/nexus-mail-admin/integration/**/*.test.ts'],
          environment: 'node',
          testTimeout: 120_000,
          hookTimeout: 180_000,
          fileParallelism: false,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/nexus-mail-rbac/src/**/*.ts', 'services/nexus-mail-admin-api/src/**/*.ts'],
      exclude: [
        '**/*.test.ts',
        '**/index.ts',
        'services/nexus-mail-admin-api/src/main.ts',
        'services/nexus-mail-admin-api/src/openapi-export.ts',
        '**/test-support/**',
      ],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
      reporter: ['text-summary', 'lcov', 'json-summary'],
    },
  },
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
