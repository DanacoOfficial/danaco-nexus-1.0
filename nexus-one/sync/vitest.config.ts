// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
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
          include: ['packages/*/test/**/*.test.ts', 'apps/api/test/unit/**/*.test.ts'],
          exclude: ['**/*.int.test.ts', '**/node_modules/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          environment: 'node',
          include: ['packages/*/test/**/*.int.test.ts', 'apps/api/test/integration/**/*.test.ts'],
          globalSetup: ['apps/api/test/support/global-setup.ts'],
          testTimeout: 120_000,
          hookTimeout: 180_000,
          fileParallelism: false,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/service-kit/src/**', 'apps/api/src/**'],
      exclude: [
        '**/index.ts',
        '**/*.d.ts',
        'apps/api/src/main.ts',
        'apps/api/src/sync-main.ts',
        // Process entry points: only wiring; the logic they call is covered.
        'apps/api/src/database/migrate-main.ts',
        'apps/api/src/openapi.ts',
        'apps/api/src/proto/generated/**',
        'packages/service-kit/src/testing/**',
      ],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
      reporter: ['text-summary', 'json-summary', 'lcov'],
    },
  },
});
