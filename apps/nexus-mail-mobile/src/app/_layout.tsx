// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/_layout.tsx
// Responsibility:   Implements _layout.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useSyncExternalStore } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ShareIntentProvider } from 'expo-share-intent';
import { ToastProvider } from '@nexus-mail/design-system/native-ui';
import { statusBarStyle } from '../appearance';
import { AccountProvider } from '../runtime/account-provider';
import { auth } from '../runtime/auth';
import { UiProvider, useUi } from '../runtime/ui-context';
import { SanitizerHost } from '../reader/sanitizer-host';
import { PassphrasePrompt } from '../components/passphrase-prompt';
import { LockGate } from '../security/lock-gate';
import { IntakeHandler } from '../share/intake-handler';
import { ReminderSync } from '../components/reminder-sync';
import { configureNotifications } from '../push/notifications';
import { FailureState, LoadingState } from '../components/states';
import { Screen } from '../components/screen';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <UiProvider>
        <ShareIntentProvider>
          <Root />
        </ShareIntentProvider>
      </UiProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const { translator, themeName } = useUi();
  const state = useSyncExternalStore(
    (listener) => auth.subscribe(listener),
    () => auth.state,
  );

  useEffect(() => {
    void auth.restore().finally(() => {
      void SplashScreen.hideAsync();
    });
  }, []);

  useEffect(() => {
    configureNotifications({ mail: translator.t('push.channel'), reminders: translator.t('push.reminderChannel') });
  }, [translator]);

  const signedIn = state === 'signed-in';
  const stack = (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="message/[id]" options={{ headerShown: true, title: '' }} />
        <Stack.Screen name="compose" options={{ presentation: 'modal' }} />
        <Stack.Screen name="assistant" options={{ presentation: 'modal' }} />
        <Stack.Screen
          name="settings"
          options={{ headerShown: true, title: translator.t('settings.title') }}
        />
        <Stack.Screen
          name="settings-sending"
          options={{ headerShown: true, title: translator.t('preferences.sectionSending') }}
        />
        <Stack.Screen
          name="settings-calendar"
          options={{ headerShown: true, title: translator.t('preferences.sectionCalendar') }}
        />
        <Stack.Screen
          name="settings-rules"
          options={{ headerShown: true, title: translator.t('rules.title') }}
        />
        <Stack.Screen
          name="settings-vacation"
          options={{ headerShown: true, title: translator.t('vacation.title') }}
        />
        <Stack.Screen
          name="settings-categories"
          options={{ headerShown: true, title: translator.t('categories.title') }}
        />
        <Stack.Screen
          name="settings-accounts"
          options={{ headerShown: true, title: translator.t('external.title') }}
        />
        <Stack.Screen
          name="settings-encryption"
          options={{ headerShown: true, title: translator.t('crypto.title') }}
        />
        <Stack.Screen
          name="settings-sharing"
          options={{ headerShown: true, title: translator.t('shared.title') }}
        />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );

  return (
    <ToastProvider dismissLabel={translator.t('notifications.dismiss')}>
      <SanitizerHost>
        <StatusBar style={statusBarStyle(themeName)} />
        {state === 'unknown' ? (
          <Screen>
            <LoadingState />
          </Screen>
        ) : signedIn ? (
          <AccountProvider
            fallback={({ problem, retry }) => (
              <Screen>{problem ? <FailureState error={problem} onRetry={retry} /> : <LoadingState />}</Screen>
            )}
          >
            <LockGate>
              <IntakeHandler />
              <ReminderSync />
              {stack}
              <PassphrasePrompt translator={translator} />
            </LockGate>
          </AccountProvider>
        ) : (
          stack
        )}
      </SanitizerHost>
    </ToastProvider>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
