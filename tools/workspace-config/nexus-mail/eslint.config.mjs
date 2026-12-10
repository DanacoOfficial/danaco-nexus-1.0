// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/workspace-config/nexus-mail/eslint.config.mjs
// Responsibility:   Implements eslint.config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/*.d.ts',
      '**/*.d.mts',
      '.run/**',
      '**/.next/**',
      '**/storybook-static/**',
      // Build output of Tauri and Gradle.
      'apps/nexus-mail-desktop/src-tauri/target/**',
      'apps/nexus-mail-desktop/src-tauri/gen/**',
      'apps/nexus-mail-mobile/android/**',
      'apps/nexus-mail-mobile/ios/**',
      // Bundle of the sanitizer for the reader WebView, built by `apps/nexus-mail-mobile/scripts/build-sanitizer.mjs`.
      'apps/nexus-mail-mobile/src/reader/sanitizer-script.generated.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      globals: globals.node,
      parserOptions: { projectService: true, tsconfigRootDir: process.cwd() },
    },
    rules: {
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      'no-console': 'error',
      // Destructuring that drops a field (`const { a: _a, ...rest } = value`) is the idiom for omitting it.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { ignoreRestSiblings: true, varsIgnorePattern: '^_', argsIgnorePattern: '^_' },
      ],
    },
  },
  // Expo config plugins and the Metro configuration are CommonJS modules read by the Expo CLI.
  {
    files: [
      'apps/nexus-mail-mobile/plugins/*.js',
      'apps/nexus-mail-mobile/targets/**/*.js',
      'apps/nexus-mail-mobile/metro.config.js',
    ],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  // Build scripts report to the terminal; the sanitizer entry runs inside the WebView of the app.
  {
    files: [
      'apps/nexus-mail-{web,admin,account-center,desktop,mobile}/scripts/**/*.mjs',
      'packages/nexus-mail-brand/scripts/**/*.mjs',
    ],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['apps/nexus-mail-mobile/scripts/sanitizer-entry.mjs'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx', '**/test/**/*.ts', 'tests/nexus-mail-client/**/*.ts'],
    rules: {
      // Module mocks replace classes with stand-ins and spread browser globals into stubs.
      '@typescript-eslint/no-extraneous-class': 'off',
      '@typescript-eslint/no-misused-spread': 'off',
      '@typescript-eslint/no-unnecessary-type-assertion': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      // Test doubles stringify fetch inputs and delete entries of in-memory stores by id.
      '@typescript-eslint/no-base-to-string': 'off',
      '@typescript-eslint/no-dynamic-delete': 'off',
      // Tests reject with non-Error values to cover defensive error formatting.
      '@typescript-eslint/prefer-promise-reject-errors': 'off',
    },
  },
  // Playwright specs run outside the TypeScript projects of the workspace (their own runner).
  {
    files: [
      '**/*.mjs',
      'apps/nexus-mail-mobile/plugins/*.js',
      'apps/nexus-mail-mobile/targets/**/*.js',
      'apps/nexus-mail-mobile/metro.config.js',
      'tests/nexus-mail-client/e2e/**/*.ts',
      'tests/nexus-mail-client/perf/**/*.ts',
      'tests/nexus-mail-client/playwright.config.ts',
      'tests/nexus-mail-client/playwright.perf.config.ts',
    ],
    ...tseslint.configs.disableTypeChecked,
  },
  // The service worker is served as is (plain script in `public/`), outside every TypeScript project.
  {
    files: ['apps/nexus-mail-web/public/**/*.js'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      globals: globals.serviceworker,
    },
  },
  // Scripts of the Maestro flows run in the JavaScript of Maestro: its objects and the -e variables are globals.
  {
    files: ['apps/nexus-mail-mobile/.maestro/scripts/*.js'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      sourceType: 'script',
      globals: {
        http: 'readonly',
        output: 'writable',
        DANACO_NEXUS_1_E2E_EMAIL: 'readonly',
        DANACO_NEXUS_1_E2E_TOKENS: 'readonly',
        DANACO_NEXUS_1_E2E_HOME_URL: 'readonly',
        DANACO_NEXUS_1_E2E_CONTROL_PLANE_URL: 'readonly',
        DANACO_NEXUS_1_E2E_MAIL_URL: 'readonly',
        DANACO_NEXUS_1_E2E_CLIENT_ID: 'readonly',
      },
    },
    rules: { ...tseslint.configs.disableTypeChecked.rules, 'no-console': 'off' },
  },
  prettier,
);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
