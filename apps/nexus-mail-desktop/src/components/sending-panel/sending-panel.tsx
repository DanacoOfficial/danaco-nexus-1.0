// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/sending-panel/sending-panel.tsx
// Responsibility:   Implements sending-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Button, Input, Select } from '@nexus-mail/design-system/web';
import { UNDO_CHOICES } from '@nexus-mail/client-core';
import type { ReceiptPolicy, UserSettings } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';

/** Sending preferences kept in the account: the time to take a message back, read receipts, the address for phishing reports. */
export function SendingPanel() {
  const { ownAccount, userSettings, reloadUserSettings, translator } = useApp();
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

  const receipts: readonly { value: ReceiptPolicy; label: string }[] = [
    { value: 'ask', label: t('preferences.receiptAsk') },
    { value: 'always', label: t('preferences.receiptAlways') },
    { value: 'never', label: t('preferences.receiptNever') },
  ];

  return (
    <div className="settings-view-group">
      <p className="settings-view-hint">{t('preferences.intro')}</p>
      <Select
        label={t('preferences.undoWindow')}
        value={String(userSettings.undoSeconds)}
        options={UNDO_CHOICES.map((seconds) => ({
          value: String(seconds),
          label: seconds === 0 ? t('preferences.undoOff') : t('preferences.undoSeconds', { count: seconds }),
        }))}
        onChange={(event) => {
          void save({ undoSeconds: Number(event.target.value) });
        }}
      />
      <Select
        label={t('preferences.receiptPolicy')}
        value={userSettings.receiptPolicy}
        options={receipts}
        onChange={(event) => {
          void save({ receiptPolicy: event.target.value as ReceiptPolicy });
        }}
      />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save({ phishingReportAddress: address.trim() });
        }}
      >
        <Input
          label={t('preferences.phishingAddress')}
          type="email"
          value={address}
          onChange={(event) => {
            setAddress(event.target.value);
          }}
        />
        <p className="settings-view-hint">{t('preferences.phishingHint')}</p>
        <Button type="submit">{t('preferences.save')}</Button>
      </form>
      <p className="settings-view-hint" role="status">
        {status}
      </p>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
