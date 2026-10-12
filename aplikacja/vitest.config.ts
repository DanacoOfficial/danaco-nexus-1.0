import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const source = (name: string) => fileURLToPath(new URL(`./packages/${name}/src/index.ts`, import.meta.url));

export default defineConfig({
  // Tests run against the sources of workspace packages, so no build is needed before testing.
  resolve: {
    alias: {
      '@nexus-mail/jmap-client': source('jmap-client'),
      '@nexus-mail/domain': source('domain'),
      '@nexus-mail/sync': source('sync'),
      '@nexus-mail/bff': source('bff'),
      '@nexus-mail/i18n': source('i18n'),
      '@nexus-mail/client-core': source('client-core'),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['packages/*/src/**/*.test.{ts,tsx}', 'apps/*/src/**/*.test.{ts,tsx}'],
          environment: 'node',
          setupFiles: ['./tests/setup/match-media.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.ts'],
          environment: 'node',
          testTimeout: 60_000,
          fileParallelism: false,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.{ts,tsx}', 'apps/*/src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.test.{ts,tsx}',
        '**/*.stories.{ts,tsx}',
        '**/test-support/**',
        '**/index.ts',
        // Routes of the Next.js applications: thin wrappers over `src/server/**` and the BFF package, which are measured;
        // the pages are exercised end to end by Playwright (`tests/e2e`, docs: dokumentacja/testy-e2e.md).
        'apps/web/src/app/**',
        'apps/account-center/src/app/**',
        'apps/admin/src/app/**',
        // Screens of the mobile app (expo-router) need a device runtime. Their logic is in `packages/client-core`
        // (measured, ADR-0087) and the screens are covered by the Maestro flows in `apps/mobile/.maestro`, listed in
        // dokumentacja/testy-e2e.md. The exclusion is kept deliberately, not forgotten.
        'apps/mobile/src/app/**',
        // The proxies of Account Center and the portal have tests; the webmail's has none yet.
        'apps/web/src/proxy.ts',
      ],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
      reporter: ['text-summary', 'lcov', 'json-summary'],
    },
  },
});
