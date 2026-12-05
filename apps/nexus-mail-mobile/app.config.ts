// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/app.config.ts
// Responsibility:   Implements app.config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { existsSync } from 'node:fs';
import type { ExpoConfig } from 'expo/config';

/** Values of the design tokens (theme.bg.canvas of light and dark, theme.accent.fill of light): the splash has the colour of the first screen. */
const SPLASH_LIGHT = '#F9FAFE';
const SPLASH_DARK = '#0D0F17';
/** Accent of the interface in the light theme (`accent.fill` of the scale `teal`, book of the mark): the colour of the notification icon. */
const ACCENT = '#0B7378';
/** Second stop of the gradient "Głębia": the colour under the layers of the adaptive icon of Android. */
const ICON_BACKGROUND = '#0C7A7E';

const googleServices = './google-services.json';
const teamIdFromEnvironment: unknown = process.env['DANACO_NEXUS_1_MAIL_APPLE_TEAM_ID'];
const appleTeamId = typeof teamIdFromEnvironment === 'string' ? teamIdFromEnvironment : undefined;

const config: ExpoConfig = {
  name: 'Nexus Mail',
  slug: 'nexus-mail',
  scheme: 'pl.danaco-core.nexus-mail',
  version: '0.1.0',
  orientation: 'default',
  icon: './assets/brand/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'pl.danaco-core.nexus-mail',
    ...(appleTeamId ? { appleTeamId } : {}),
    icon: {
      light: './assets/brand/ios-icon.png',
      dark: './assets/brand/ios-icon-dark.png',
      tinted: './assets/brand/ios-icon-tinted.png',
    },
    entitlements: { 'com.apple.security.application-groups': ['group.pl.danaco-core.nexus-mail'] },
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: 'pl.danacocore.nexusmail',
    versionCode: Number(process.env['DANACO_NEXUS_1_MAIL_VERSION_CODE'] ?? '1'),
    ...(existsSync(googleServices) ? { googleServicesFile: googleServices } : {}),
    adaptiveIcon: {
      backgroundColor: ICON_BACKGROUND,
      foregroundImage: './assets/brand/android-icon-foreground.png',
      backgroundImage: './assets/brand/android-icon-background.png',
      monochromeImage: './assets/brand/android-icon-monochrome.png',
    },
    permissions: ['POST_NOTIFICATIONS', 'USE_BIOMETRIC', 'INTERNET'],
    // With the predictive back gesture of Android the system back closed the whole app from every screen.
    predictiveBackGestureEnabled: false,
    intentFilters: [
      { action: 'VIEW', category: ['BROWSABLE', 'DEFAULT'], data: [{ scheme: 'mailto' }] },
      { action: 'SENDTO', category: ['DEFAULT'], data: [{ scheme: 'mailto' }] },
    ],
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    // WebCrypto for Hermes: sealing of the secret keys of the person and S/MIME (ADR-0097).
    'react-native-quick-crypto',
    'expo-sqlite',
    'expo-localization',
    'expo-web-browser',
    'expo-system-ui',
    ['expo-document-picker', { iCloudContainerEnvironment: 'Production' }],
    [
      'expo-image-picker',
      { photosPermission: 'Nexus Mail potrzebuje dostępu do zdjęć, żeby dołączyć je do wiadomości.' },
    ],
    ['expo-local-authentication', { faceIDPermission: 'Nexus Mail używa Face ID do odblokowania poczty.' }],
    [
      'expo-notifications',
      { icon: './assets/brand/notification-icon.png', color: ACCENT, defaultChannel: 'mail' },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/brand/splash-icon.png',
        imageWidth: 200,
        backgroundColor: SPLASH_LIGHT,
        dark: { image: './assets/brand/splash-icon-dark.png', backgroundColor: SPLASH_DARK },
      },
    ],
    [
      'expo-share-intent',
      {
        iosActivationRules: {
          NSExtensionActivationSupportsText: true,
          NSExtensionActivationSupportsWebURLWithMaxCount: 1,
          NSExtensionActivationSupportsWebPageWithMaxCount: 1,
          NSExtensionActivationSupportsImageWithMaxCount: 10,
          NSExtensionActivationSupportsFileWithMaxCount: 10,
        },
        androidIntentFilters: ['text/*', 'image/*'],
        androidMultiIntentFilters: ['image/*', '*/*'],
      },
    ],
    [
      'react-native-android-widget',
      {
        widgets: [
          {
            name: 'UnreadMail',
            label: 'Nexus Mail',
            description: 'Liczba nieprzeczytanych wiadomości i skrót do pisania.',
            minWidth: '120dp',
            minHeight: '110dp',
            targetCellWidth: 2,
            targetCellHeight: 2,
            resizeMode: 'horizontal|vertical',
            updatePeriodMillis: 1_800_000,
          },
        ],
      },
    ],
    '@bacons/apple-targets',
    './plugins/android-release-signing.js',
    './plugins/development-cleartext.js',
  ],
  experiments: { typedRoutes: true },
};

export default config;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
