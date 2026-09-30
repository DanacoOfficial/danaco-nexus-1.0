import { playwright } from '@vitest/browser-playwright';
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
      {
        // The portal runs in real Chromium: WebAuthn, <dialog>, FormData and fetch behave as in
        // the product. Its own Vite config supplies React and the design-system source condition.
        extends: './apps/portal/vite.config.ts',
        // Pre-bundled up front: discovering these mid-run makes Vite reload the optimizer, and a
        // browser tester loading during that reload never becomes ready.
        optimizeDeps: {
          noDiscovery: true,
          include: [
            'react',
            'react/jsx-runtime',
            'react/jsx-dev-runtime',
            'react-dom',
            'react-dom/client',
            'react-router',
            'openapi-fetch',
            '@simplewebauthn/browser',
            '@testing-library/react',
            '@testing-library/user-event',
          ],
        },
        test: {
          name: 'portal',
          root: './apps/portal',
          // One tester iframe at a time: with the integration containers busy on the same host,
          // parallel iframes starve each other and miss the readiness deadline.
          fileParallelism: false,
          include: ['test/**/*.test.tsx', 'test/**/*.test.ts'],
          browser: {
            enabled: true,
            headless: true,
            // Shared CI hosts run the integration containers at the same time; give the browser
            // tester longer than the default minute to boot before counting it as failed.
            connectTimeout: 180_000,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/service-kit/src/**', 'apps/api/src/**', 'apps/portal/src/**'],
      exclude: [
        '**/index.ts',
        '**/*.d.ts',
        'apps/portal/src/main.tsx',
        'apps/api/src/main.ts',
        'apps/api/src/sync-main.ts',
        // Process entry points: only wiring; the logic they call is covered.
        'apps/api/src/database/migrate-main.ts',
        'apps/api/src/jobs/purge-accounts.ts',
        'apps/api/src/openapi.ts',
        'apps/api/src/proto/generated/**',
        'packages/service-kit/src/testing/**',
      ],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
      reporter: ['text-summary', 'json-summary', 'lcov'],
    },
  },
});
