// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/security/lock-gate.tsx
// Responsibility:   Implements lock-gate.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { Button, type NativeTheme, useStyles } from '@nexus-mail/design-system/native-ui';
import { Screen } from '../components/screen';
import { useUi } from '../runtime/ui-context';
import { LockPolicy } from './lock-policy';
import { forgetAccount, useAccount } from '../runtime/account-provider';
import { signOut } from '../runtime/auth';
import { authenticate, deviceCanAuthenticate } from './biometric';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[4], padding: space[6] },
    title: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.xl,
      fontWeight: fontWeight.bold,
      textAlign: 'center',
    },
    problem: {
      color: color.textDanger,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      textAlign: 'center',
    },
  } as const;
}

/**
 * Keeps the mailbox behind the fingerprint or face when the person turned the lock on: at the start of the
 * app and when it comes back after more than the grace period in the background.
 */
export function LockGate({ children }: { children: ReactNode }) {
  const { settings, translator } = useUi();
  const { store } = useAccount();
  const t = translator.t;
  const styles = useStyles(createStyles);
  const enabled = useRef(settings.biometricLock);
  enabled.current = settings.biometricLock;
  const policy = useRef<LockPolicy | null>(null);
  policy.current ??= new LockPolicy(() => enabled.current);
  const [locked, setLocked] = useState(policy.current.locked);
  const [failed, setFailed] = useState(false);
  const [noScreenLock, setNoScreenLock] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') policy.current?.onBackground();
      else if (state === 'active' && policy.current) setLocked(policy.current.onForeground());
    });
    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    policy.current?.refresh();
    setLocked(policy.current?.locked ?? false);
  }, [settings.biometricLock]);

  const unlock = useCallback(async () => {
    setFailed(false);
    setNoScreenLock(false);
    // Without any way to ask (no biometrics, no device code) the lock stays shut: opening it silently would make
    // it worthless. The person can sign out, which removes the copy of the mailbox from the phone.
    if (!(await deviceCanAuthenticate())) {
      setNoScreenLock(true);
      return;
    }
    const ok = await authenticate(t('lock.reason'), t('actions.cancel'));
    if (ok) {
      policy.current?.unlock();
      setLocked(false);
    } else {
      setFailed(true);
    }
  }, [t]);

  useEffect(() => {
    if (locked) void unlock();
  }, [locked, unlock]);

  if (!locked) return <>{children}</>;
  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.body}>
        <Text style={styles.title} accessibilityRole="header">
          {t('lock.title')}
        </Text>
        {failed ? (
          <Text style={styles.problem} accessibilityRole="alert">
            {t('lock.failed')}
          </Text>
        ) : null}
        {noScreenLock ? (
          <Text style={styles.problem} accessibilityRole="alert">
            {t('lock.noScreenLock')}
          </Text>
        ) : null}
        <Button title={t('lock.unlock')} variant="primary" size="lg" onPress={() => void unlock()} />
        {noScreenLock ? (
          <Button
            title={t('lock.signOut')}
            size="lg"
            onPress={() => {
              // Signing out removes the local copy and its key too, as the sign-out in the settings does.
              void forgetAccount(store)
                .catch(() => undefined)
                .then(() => signOut());
            }}
          />
        ) : null}
      </View>
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
