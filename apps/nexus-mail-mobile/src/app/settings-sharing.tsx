// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/settings-sharing.tsx
// Responsibility:   Implements settings-sharing.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  Button,
  ConfirmAction,
  Input,
  type NativeTheme,
  Select,
  useStyles,
} from '@nexus-mail/design-system/native-ui';
import { describeError } from '@nexus-mail/client-core';
import { useLoad } from '@nexus-mail/client-core/react';
import type { DelegateAccess } from '@nexus-mail/jmap-client';
import { Screen } from '../components/screen';
import { FailureState, LoadingState } from '../components/states';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    body: { gap: space[3], padding: space[4] },
    hint: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    item: {
      gap: space[2],
      padding: space[3],
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: theme.radius.md,
    },
    status: { color: color.text, fontFamily: theme.fontFamily },
  } as const;
}

/** Delegation of the person's own mailbox to colleagues (JMAP Sharing): read, or read and send as the owner. */
export default function SharingScreen() {
  const styles = useStyles(createStyles);
  const { ownAccount, account } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
  const sharing = ownAccount.sharing();
  const own = account === ownAccount;
  const delegates = useLoad(() => sharing.delegates(), [ownAccount]);
  const [email, setEmail] = useState('');
  const [access, setAccess] = useState<DelegateAccess>('read');
  const [status, setStatus] = useState<string | null>(null);

  if (!own)
    return (
      <Screen>
        <Text style={[styles.hint, styles.body]}>{t('shared.onlyOwn')}</Text>
      </Screen>
    );
  if (delegates.status === 'loading')
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  if (delegates.status === 'failed')
    return (
      <Screen>
        <FailureState error={delegates.error} onRetry={delegates.reload} />
      </Screen>
    );

  const fail = (error: unknown) => {
    const human = describeError(error);
    setStatus(t(human.key, human.params));
  };

  const grant = async () => {
    try {
      const person = await sharing.findPrincipal(email.trim());
      if (!person) {
        setStatus(t('shared.notFound'));
        return;
      }
      await sharing.share(person.id, access);
      setEmail('');
      setStatus(t('shared.granted'));
      delegates.reload();
    } catch (error) {
      fail(error);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.hint}>{t('shared.intro')}</Text>
        {delegates.data.length === 0 ? <Text style={styles.hint}>{t('shared.none')}</Text> : null}
        {delegates.data.map((delegate) => (
          <View key={delegate.id} style={styles.item}>
            <Text style={styles.status}>
              {delegate.name} ({delegate.email})
            </Text>
            <Text style={styles.hint}>
              {delegate.access === 'read' ? t('shared.read') : t('shared.readSend')}
            </Text>
            <ConfirmAction
              label={t('shared.revoke')}
              accessibilityLabel={`${t('shared.revoke')} ${delegate.email}`}
              title={t('confirm.revokeTitle')}
              description={t('confirm.irreversible')}
              target={delegate.email}
              confirmLabel={t('shared.revoke')}
              cancelLabel={t('actions.cancel')}
              closeLabel={t('actions.close')}
              size="sm"
              variant="danger"
              onConfirm={() =>
                sharing.share(delegate.id, null).then(() => {
                  setStatus(t('shared.revoked'));
                  delegates.reload();
                }, fail)
              }
            />
          </View>
        ))}
        <View style={styles.item}>
          <Input
            label={t('shared.address')}
            value={email}
            keyboardType="email-address"
            autoCapitalize="none"
            onChangeText={setEmail}
          />
          <Select
            label={t('shared.access')}
            value={access}
            closeLabel={t('actions.close')}
            options={[
              { value: 'read', label: t('shared.read') },
              { value: 'read-send', label: t('shared.readSend') },
            ]}
            onChange={(value) => {
              setAccess(value as DelegateAccess);
            }}
          />
          <Button
            title={t('shared.grant')}
            variant="primary"
            disabled={email.trim() === ''}
            onPress={() => void grant()}
          />
        </View>
        <Text style={styles.status} accessibilityLiveRegion="polite">
          {status}
        </Text>
      </ScrollView>
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
