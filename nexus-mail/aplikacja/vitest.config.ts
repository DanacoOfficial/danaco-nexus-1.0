// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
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
      // The React bindings of `client-core` are a subpath export; it has to precede the package itself.
      '@nexus-mail/client-core/react': fileURLToPath(new URL('./packages/client-core/src/react/index.ts', import.meta.url)),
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
        // Desktop screens are driven by the WebdriverIO specs in `apps/desktop/e2e/specs`; their logic is in
        // `packages/client-core`. Spec of each screen: dokumentacja/testy-e2e.md, section 8.
        'apps/desktop/src/components/account-gate/**',
        'apps/desktop/src/components/sign-in-screen/**',
        'apps/desktop/src/components/splash/**',
        'apps/desktop/src/components/app-shell/**',
        'apps/desktop/src/components/folder-list/**',
        'apps/desktop/src/components/message-list-pane/**',
        'apps/desktop/src/components/mail-view/**',
        'apps/desktop/src/components/reader-pane/reader-pane.tsx',
        'apps/desktop/src/components/message-frame/**',
        'apps/desktop/src/components/message-tools/**',
        'apps/desktop/src/components/compose-window/compose-window.tsx',
        'apps/desktop/src/components/state-views.tsx',
        'apps/desktop/src/components/unified-view/**',
        'apps/desktop/src/windows/**',
        'apps/desktop/src/components/contacts-view/**',
        'apps/desktop/src/components/notes-view/**',
        'apps/desktop/src/components/calendar-view/**',
        'apps/desktop/src/components/calendars-dialog/**',
        'apps/desktop/src/components/tasks-view/**',
        'apps/desktop/src/components/assistant-sidebar/**',
        'apps/desktop/src/components/settings-view/**',
        'apps/desktop/src/components/identities-panel/**',
        'apps/desktop/src/components/templates-panel/**',
        'apps/desktop/src/components/shortcuts/**',
        'apps/desktop/src/components/sending-panel/**',
        'apps/desktop/src/components/calendar-preferences/**',
        'apps/desktop/src/components/rules-editor/**',
        'apps/desktop/src/components/vacation-editor/**',
        'apps/desktop/src/components/categories-editor/**',
        'apps/desktop/src/components/external-accounts-panel/**',
        'apps/desktop/src/components/sharing-panel/**',
        // Mobile building blocks and providers run in the Maestro flows in `apps/mobile/.maestro`
        // (dokumentacja/testy-e2e.md, section 8).
        'apps/mobile/src/components/event-editor.tsx',
        'apps/mobile/src/components/task-editor.tsx',
        'apps/mobile/src/components/repeat-field.tsx',
        'apps/mobile/src/components/reminders-field.tsx',
        'apps/mobile/src/components/date-time-field.tsx',
        'apps/mobile/src/components/calendars-manager.tsx',
        'apps/mobile/src/components/folder-manager.tsx',
        'apps/mobile/src/components/message-tools.tsx',
        'apps/mobile/src/components/connection-notice.tsx',
        'apps/mobile/src/components/compose-assistant.tsx',
        'apps/mobile/src/components/states.tsx',
        'apps/mobile/src/components/screen.tsx',
        'apps/mobile/src/reader/message-body.tsx',
        'apps/mobile/src/reader/sanitizer-host.tsx',
        'apps/mobile/src/runtime/account-provider.tsx',
        'apps/mobile/src/runtime/ui-context.tsx',
      ],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
      reporter: ['text-summary', 'lcov', 'json-summary'],
    },
  },
});
