import { playwright } from '@vitest/browser-playwright';
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// SWC emits decorator metadata, which NestJS dependency injection relies on. It also compiles the
// TypeScript sources of the injected @nexus/service-kit, which live under node_modules (ADR-0022).
const plugins = [
  swc.vite({
    exclude: [/node_modules\/(?!\.pnpm\/@nexus\+service-kit|@nexus\/service-kit)/],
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
          include: ['apps/api/test/unit/**/*.test.ts', 'packages/*/test/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          environment: 'node',
          include: ['apps/api/test/integration/**/*.test.ts'],
          globalSetup: ['apps/api/test/support/global-setup.ts'],
          testTimeout: 120_000,
          hookTimeout: 300_000,
          fileParallelism: false,
        },
      },
      {
        // Portal components run in real Chromium, one tester at a time (shared CI hosts).
        extends: './apps/portal/vite.config.ts',
        optimizeDeps: {
          noDiscovery: true,
          include: [
            'react',
            'react/jsx-runtime',
            'react/jsx-dev-runtime',
            'react-dom',
            'react-dom/client',
            'react-router',
            'react-markdown',
            'remark-gfm',
            'rehype-highlight',
            'openapi-fetch',
            '@testing-library/react',
            '@testing-library/user-event',
          ],
        },
        test: {
          name: 'portal',
          root: './apps/portal',
          include: ['test/**/*.test.tsx', 'test/**/*.test.ts'],
          fileParallelism: false,
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['apps/api/src/**', 'apps/portal/src/**', 'packages/*/src/**'],
      exclude: [
        '**/*.d.ts',
        'apps/portal/src/main.tsx',
        // Process entry points: only wiring; the logic they call is covered.
        'apps/api/src/main.ts',
        'apps/api/src/database/migrate-main.ts',
      ],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
      reporter: ['text-summary', 'json-summary', 'lcov'],
    },
  },
});
