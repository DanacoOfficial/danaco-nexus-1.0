// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/workspace-config/nexus-mail/vitest.config.ts
// Responsibility:   Implements vitest.config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const source = (name: string) => fileURLToPath(new URL(`../../../packages/nexus-mail-${name}/src/index.ts`, import.meta.url));

export default defineConfig({
  root: new URL('../../../', import.meta.url).pathname,
  // Tests run against the sources of workspace packages, so no build is needed before testing.
  resolve: {
    alias: {
      '@nexus-mail/jmap-client': source('jmap-client'),
      '@nexus-mail/domain': source('domain'),
      '@nexus-mail/sync': source('sync'),
      '@nexus-mail/bff': source('bff'),
      '@nexus-mail/i18n': source('i18n'),
      // The React bindings of `client-core` are a subpath export; it has to precede the package itself.
      '@nexus-mail/client-core/react': fileURLToPath(new URL('../../../packages/nexus-mail-client-core/src/react/index.ts', import.meta.url)),
      '@nexus-mail/client-core': source('client-core'),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['packages/nexus-mail-{bff,brand,client-core,design-system,domain,i18n,jmap-client,sync}/src/**/*.test.{ts,tsx}', 'apps/nexus-mail-{web,admin,account-center,desktop,mobile}/src/**/*.test.{ts,tsx}'],
          environment: 'node',
          setupFiles: ['./tests/nexus-mail-client/setup/match-media.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['tests/nexus-mail-client/integration/**/*.test.ts'],
          environment: 'node',
          testTimeout: 60_000,
          fileParallelism: false,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/nexus-mail-{bff,brand,client-core,design-system,domain,i18n,jmap-client,sync}/src/**/*.{ts,tsx}', 'apps/nexus-mail-{web,admin,account-center,desktop,mobile}/src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.test.{ts,tsx}',
        '**/*.stories.{ts,tsx}',
        '**/test-support/**',
        '**/index.ts',
        // Routes of the Next.js applications: thin wrappers over `src/server/**` and the BFF package, which are measured;
        // the pages are exercised end to end by Playwright (`tests/nexus-mail-client/e2e`, docs: dokumentacja/testy-e2e.md).
        'apps/nexus-mail-web/src/app/**',
        'apps/nexus-mail-account-center/src/app/**',
        'apps/nexus-mail-admin/src/app/**',
        // Screens of the mobile app (expo-router) need a device runtime. Their logic is in `packages/nexus-mail-client-core`
        // (measured, ADR-0087) and the screens are covered by the Maestro flows in `apps/nexus-mail-mobile/.maestro`, listed in
        // dokumentacja/testy-e2e.md. The exclusion is kept deliberately, not forgotten.
        'apps/nexus-mail-mobile/src/app/**',
        // Desktop screens are driven by the WebdriverIO specs in `apps/nexus-mail-desktop/e2e/specs`; their logic is in
        // `packages/nexus-mail-client-core`. Spec of each screen: dokumentacja/testy-e2e.md, section 8.
        'apps/nexus-mail-desktop/src/components/account-gate/**',
        'apps/nexus-mail-desktop/src/components/sign-in-screen/**',
        'apps/nexus-mail-desktop/src/components/splash/**',
        'apps/nexus-mail-desktop/src/components/app-shell/**',
        'apps/nexus-mail-desktop/src/components/folder-list/**',
        'apps/nexus-mail-desktop/src/components/message-list-pane/**',
        'apps/nexus-mail-desktop/src/components/mail-view/**',
        'apps/nexus-mail-desktop/src/components/reader-pane/reader-pane.tsx',
        'apps/nexus-mail-desktop/src/components/message-frame/**',
        'apps/nexus-mail-desktop/src/components/message-tools/**',
        'apps/nexus-mail-desktop/src/components/compose-window/compose-window.tsx',
        'apps/nexus-mail-desktop/src/components/state-views.tsx',
        'apps/nexus-mail-desktop/src/components/unified-view/**',
        'apps/nexus-mail-desktop/src/windows/**',
        'apps/nexus-mail-desktop/src/components/contacts-view/**',
        'apps/nexus-mail-desktop/src/components/notes-view/**',
        'apps/nexus-mail-desktop/src/components/calendar-view/**',
        'apps/nexus-mail-desktop/src/components/calendars-dialog/**',
        'apps/nexus-mail-desktop/src/components/tasks-view/**',
        'apps/nexus-mail-desktop/src/components/assistant-sidebar/**',
        'apps/nexus-mail-desktop/src/components/settings-view/**',
        'apps/nexus-mail-desktop/src/components/identities-panel/**',
        'apps/nexus-mail-desktop/src/components/templates-panel/**',
        'apps/nexus-mail-desktop/src/components/shortcuts/**',
        'apps/nexus-mail-desktop/src/components/sending-panel/**',
        'apps/nexus-mail-desktop/src/components/calendar-preferences/**',
        'apps/nexus-mail-desktop/src/components/rules-editor/**',
        'apps/nexus-mail-desktop/src/components/vacation-editor/**',
        'apps/nexus-mail-desktop/src/components/categories-editor/**',
        'apps/nexus-mail-desktop/src/components/external-accounts-panel/**',
        'apps/nexus-mail-desktop/src/components/sharing-panel/**',
        // Mobile building blocks and providers run in the Maestro flows in `apps/nexus-mail-mobile/.maestro`
        // (dokumentacja/testy-e2e.md, section 8).
        'apps/nexus-mail-mobile/src/components/event-editor.tsx',
        'apps/nexus-mail-mobile/src/components/task-editor.tsx',
        'apps/nexus-mail-mobile/src/components/repeat-field.tsx',
        'apps/nexus-mail-mobile/src/components/reminders-field.tsx',
        'apps/nexus-mail-mobile/src/components/date-time-field.tsx',
        'apps/nexus-mail-mobile/src/components/calendars-manager.tsx',
        'apps/nexus-mail-mobile/src/components/folder-manager.tsx',
        'apps/nexus-mail-mobile/src/components/message-tools.tsx',
        'apps/nexus-mail-mobile/src/components/connection-notice.tsx',
        'apps/nexus-mail-mobile/src/components/compose-assistant.tsx',
        'apps/nexus-mail-mobile/src/components/states.tsx',
        'apps/nexus-mail-mobile/src/components/screen.tsx',
        'apps/nexus-mail-mobile/src/reader/message-body.tsx',
        'apps/nexus-mail-mobile/src/reader/sanitizer-host.tsx',
        'apps/nexus-mail-mobile/src/runtime/account-provider.tsx',
        'apps/nexus-mail-mobile/src/runtime/ui-context.tsx',
      ],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
      reporter: ['text-summary', 'lcov', 'json-summary'],
    },
  },
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
