// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/settings.tsx
// Responsibility:   Implements settings.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Button, type NativeTheme, Select, useStyles, useToast } from '@nexus-mail/design-system/native-ui';
import { describeError } from '@nexus-mail/client-core';
import { THEME_NAMES, type ThemeChoice } from '../appearance';
import { Screen } from '../components/screen';
import { useAccount, forgetAccount } from '../runtime/account-provider';
import { signOut } from '../runtime/auth';
import { disablePush, enablePush, releasePush } from '../runtime/push-service';
import { useUi } from '../runtime/ui-context';
import { deviceCanAuthenticate } from '../security/biometric';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    body: { gap: space[5], padding: space[4] },
    group: {
      gap: space[3],
      padding: space[4],
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: theme.radius.md,
      backgroundColor: color.surface,
    },
    heading: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.lg,
      fontWeight: fontWeight.semibold,
    },
    hint: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
  } as const;
}

export default function SettingsScreen() {
  const styles = useStyles(createStyles);
  const toast = useToast();
  const { translator, settings, changeSettings } = useUi();
  const { ownAccount: account, store, repository } = useAccount();
  const router = useRouter();
  const t = translator.t;
  const [biometrics, setBiometrics] = useState(true);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    void deviceCanAuthenticate().then(setBiometrics, () => {
      setBiometrics(false);
    });
    void repository.pendingChanges().then(setPending);
  }, [repository]);

  const toggleNotifications = async () => {
    const next = !settings.notifications;
    changeSettings({ notifications: next });
    try {
      if (next) {
        const result = await enablePush(account);
        if (result === 'denied') {
          toast.show({ title: t('push.denied'), tone: 'warning' });
          changeSettings({ notifications: false });
        }
      } else {
        await disablePush(account);
      }
    } catch (error) {
      const human = describeError(error);
      toast.show({
        title: t('push.registerFailed'),
        description: t(human.key, human.params),
        tone: 'danger',
      });
    }
  };

  /** Signing out removes the push registration first, so a signed-out phone stops getting notifications. */
  const leave = async () => {
    try {
      await releasePush(account);
    } catch {
      // Without a connection the registration cannot be removed now; signing out must still work.
    }
    try {
      await forgetAccount(store);
    } finally {
      await signOut();
    }
  };

  const themeNames: Record<ThemeChoice, string> = {
    system: t('settings.themeSystem'),
    light: t('theme.light'),
    dark: t('theme.dark'),
    amoled: t('theme.amoled'),
    midnight: t('theme.midnight'),
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.group}>
          <Text style={styles.heading} accessibilityRole="header">
            {t('settings.appearance')}
          </Text>
          <Select
            label={t('settings.theme')}
            value={settings.theme}
            closeLabel={t('actions.close')}
            options={(['system', ...THEME_NAMES] as ThemeChoice[]).map((value) => ({
              value,
              label: themeNames[value],
            }))}
            onChange={(value) => {
              changeSettings({ theme: value as ThemeChoice });
            }}
          />
          <Select
            label={t('settings.language')}
            value={settings.locale}
            closeLabel={t('actions.close')}
            options={[
              { value: 'system', label: t('settings.themeSystem') },
              { value: 'pl', label: 'Polski' },
              { value: 'en', label: 'English' },
            ]}
            onChange={(value) => {
              changeSettings({ locale: value as 'system' | 'pl' | 'en' });
            }}
          />
        </View>
        <View style={styles.group}>
          <Text style={styles.heading} accessibilityRole="header">
            {t('settings.sections')}
          </Text>
          <Button
            title={t('preferences.sectionSending')}
            onPress={() => {
              router.push('/settings-sending');
            }}
          />
          <Button
            title={t('preferences.sectionCalendar')}
            onPress={() => {
              router.push('/settings-calendar');
            }}
          />
          <Button
            title={t('settings.sectionRules')}
            onPress={() => {
              router.push('/settings-rules');
            }}
          />
          <Button
            title={t('settings.sectionVacation')}
            onPress={() => {
              router.push('/settings-vacation');
            }}
          />
          <Button
            title={t('crypto.title')}
            onPress={() => {
              router.push('/settings-encryption');
            }}
          />
          <Button
            title={t('settings.sectionCategories')}
            onPress={() => {
              router.push('/settings-categories');
            }}
          />
          <Button
            title={t('settings.sectionAccounts')}
            onPress={() => {
              router.push('/settings-accounts');
            }}
          />
          <Button
            title={t('settings.sectionSharing')}
            onPress={() => {
              router.push('/settings-sharing');
            }}
          />
        </View>
        <View style={styles.group}>
          <Text style={styles.heading} accessibilityRole="header">
            {t('settings.notifications')}
          </Text>
          <Text style={styles.hint}>{t('settings.notificationsHint')}</Text>
          <Text style={styles.hint} accessibilityLiveRegion="polite">
            {settings.notifications ? t('settings.on') : t('settings.off')}
          </Text>
          <Button
            title={settings.notifications ? t('settings.notifications') : t('push.enable')}
            variant={settings.notifications ? 'primary' : 'secondary'}
            onPress={() => void toggleNotifications()}
          />
        </View>
        <View style={styles.group}>
          <Text style={styles.heading} accessibilityRole="header">
            {t('settings.biometric')}
          </Text>
          <Text style={styles.hint}>
            {biometrics ? t('settings.biometricHint') : t('settings.biometricUnavailable')}
          </Text>
          <Text style={styles.hint} accessibilityLiveRegion="polite">
            {settings.biometricLock ? t('settings.on') : t('settings.off')}
          </Text>
          <Button
            title={t('settings.biometric')}
            disabled={!biometrics}
            variant={settings.biometricLock ? 'primary' : 'secondary'}
            onPress={() => {
              changeSettings({ biometricLock: !settings.biometricLock });
            }}
          />
        </View>
        <View style={styles.group}>
          <Text style={styles.heading} accessibilityRole="header">
            {t('settings.offline')}
          </Text>
          <Text style={styles.hint}>{t('settings.offlineHint')}</Text>
          {pending > 0 ? <Text style={styles.hint}>{t('states.offline')}</Text> : null}
          <Button
            title={t('settings.clearOffline')}
            onPress={() => {
              void forgetAccount(store).then(() => {
                toast.show({ title: t('settings.cleared'), tone: 'success' });
                setPending(0);
              });
            }}
          />
        </View>
        <View style={styles.group}>
          <Text style={styles.heading} accessibilityRole="header">
            {t('settings.about')}
          </Text>
          <Text style={styles.hint}>
            {t('settings.version', { version: Constants.expoConfig?.version ?? '' })}
          </Text>
          <Button
            title={t('signin.signOut')}
            variant="danger"
            onPress={() => {
              void leave();
            }}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
