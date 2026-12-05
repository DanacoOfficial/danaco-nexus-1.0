// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/settings-sending.tsx
// Responsibility:   Implements settings-sending.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button, Input, type NativeTheme, Select, useStyles } from '@nexus-mail/design-system/native-ui';
import { UNDO_CHOICES } from '@nexus-mail/client-core';
import type { ReceiptPolicy, UserSettings } from '@nexus-mail/jmap-client';
import { Screen } from '../components/screen';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    body: { gap: space[4], padding: space[4] },
    hint: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    status: { color: color.text, fontFamily: theme.fontFamily },
  } as const;
}

/** Sending preferences kept in the account: the time to take a message back, read receipts, the address for phishing reports. */
export default function SendingSettingsScreen() {
  const styles = useStyles(createStyles);
  const { ownAccount, userSettings, reloadUserSettings } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
  const [address, setAddress] = useState(userSettings.phishingReportAddress);
  const [status, setStatus] = useState<string | null>(null);

  const save = async (change: Partial<UserSettings>) => {
    try {
      await (await ownAccount.settings()).update(change);
      reloadUserSettings();
      setStatus(t('preferences.saved'));
    } catch {
      setStatus(t('preferences.saveFailed'));
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.hint}>{t('preferences.intro')}</Text>
        <Select
          label={t('preferences.undoWindow')}
          value={String(userSettings.undoSeconds)}
          closeLabel={t('actions.close')}
          options={UNDO_CHOICES.map((seconds) => ({
            value: String(seconds),
            label: seconds === 0 ? t('preferences.undoOff') : t('preferences.undoSeconds', { count: seconds }),
          }))}
          onChange={(value) => {
            void save({ undoSeconds: Number(value) });
          }}
        />
        <Select
          label={t('preferences.receiptPolicy')}
          value={userSettings.receiptPolicy}
          closeLabel={t('actions.close')}
          options={[
            { value: 'ask', label: t('preferences.receiptAsk') },
            { value: 'always', label: t('preferences.receiptAlways') },
            { value: 'never', label: t('preferences.receiptNever') },
          ]}
          onChange={(value) => {
            void save({ receiptPolicy: value as ReceiptPolicy });
          }}
        />
        <View>
          <Input
            label={t('preferences.phishingAddress')}
            value={address}
            autoCapitalize="none"
            keyboardType="email-address"
            onChangeText={setAddress}
          />
          <Text style={styles.hint}>{t('preferences.phishingHint')}</Text>
        </View>
        <Button
          title={t('preferences.save')}
          onPress={() => {
            void save({ phishingReportAddress: address.trim() });
          }}
        />
        <Text style={styles.status} accessibilityLiveRegion="polite">
          {status ?? ''}
        </Text>
      </ScrollView>
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
