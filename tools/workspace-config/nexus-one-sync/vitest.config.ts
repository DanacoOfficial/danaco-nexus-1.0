// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/workspace-config/nexus-one-sync/vitest.config.ts
// Responsibility:   Implements vitest.config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// SWC emits decorator metadata, which NestJS dependency injection relies on.
const plugins = [
  swc.vite({
    module: { type: 'es6' },
    jsc: {
      target: 'es2023',
      parser: { syntax: 'typescript', decorators: true },
      transform: { legacyDecorator: true, decoratorMetadata: true },
    },
  }),
];

export default defineConfig({
  root: new URL('../../../', import.meta.url).pathname,
  plugins,
  resolve: { conditions: ['nexus-source', 'node', 'import', 'default'] },
  // Node-environment tests resolve through the SSR resolver.
  ssr: {
    resolve: {
      conditions: ['nexus-source', 'node', 'import', 'default'],
      externalConditions: ['nexus-source'],
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['packages/nexus-one-service-kit/test/**/*.test.ts', 'services/nexus-one-sync/test/unit/**/*.test.ts'],
          exclude: ['**/*.int.test.ts', '**/node_modules/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          environment: 'node',
          include: ['packages/nexus-one-service-kit/test/**/*.int.test.ts', 'services/nexus-one-sync/test/integration/**/*.test.ts'],
          globalSetup: ['services/nexus-one-sync/test/support/global-setup.ts'],
          testTimeout: 120_000,
          hookTimeout: 180_000,
          fileParallelism: false,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/nexus-one-service-kit/src/**', 'services/nexus-one-sync/src/**'],
      exclude: [
        '**/index.ts',
        '**/*.d.ts',
        'services/nexus-one-sync/src/main.ts',
        'services/nexus-one-sync/src/sync-main.ts',
        // Process entry points: only wiring; the logic they call is covered.
        'services/nexus-one-sync/src/database/migrate-main.ts',
        'services/nexus-one-sync/src/openapi.ts',
        'services/nexus-one-sync/src/proto/generated/**',
        'packages/nexus-one-service-kit/src/testing/**',
      ],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
      reporter: ['text-summary', 'json-summary', 'lcov'],
    },
  },
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
