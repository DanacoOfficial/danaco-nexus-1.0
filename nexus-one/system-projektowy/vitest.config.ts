// Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
import { playwright } from '@vitest/browser-playwright';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Components run in real Chromium: shadow DOM focus, <dialog>, ElementInternals and
// form association are not faithfully emulated by DOM shims.
const browser = () => ({
  enabled: true,
  headless: true,
  provider: playwright(),
  instances: [{ browser: 'chromium' as const }],
});

export default defineConfig({
  plugins: [react()],
  resolve: { conditions: ['nexus-source', 'module', 'browser', 'default'] },
  test: {
    globalSetup: ['./test-setup/build-tokens.ts'],
    projects: [
      {
        extends: true,
        test: {
          name: 'tokens',
          environment: 'node',
          include: ['packages/tokens/test/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: { name: 'brand', environment: 'node', include: ['packages/brand/test/**/*.test.ts'] },
      },
      {
        extends: true,
        test: { name: 'lit', browser: browser(), include: ['packages/lit/test/**/*.test.ts'] },
      },
      {
        extends: true,
        test: { name: 'react', browser: browser(), include: ['packages/react/test/**/*.test.tsx'] },
      },
      {
        extends: true,
        test: {
          name: 'styles',
          environment: 'node',
          include: ['packages/styles/test/**/*.test.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: [
        'packages/tokens/src/**',
        'packages/tokens/scripts/render.mjs',
        'packages/brand/src/**',
        'packages/lit/src/**',
        'packages/react/src/**',
        'packages/styles/src/**/*.ts',
      ],
      exclude: ['**/*.d.ts', '**/index.ts', '**/*.md'],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
      reporter: ['text-summary', 'json-summary', 'lcov'],
    },
  },
});
