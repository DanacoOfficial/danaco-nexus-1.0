// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/message-tools.tsx
// Responsibility:   Implements message-tools.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Chip, type NativeTheme, useStyles } from '@nexus-mail/design-system/native-ui';
import { followUpChange, type MessageChange, toggleCategory, togglePinned } from '@nexus-mail/client-core';
import { categoryKeyword, dueDates, PINNED_KEYWORD, snoozeChoices } from '@nexus-mail/domain';
import type { Email } from '@nexus-mail/jmap-client';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';
import { DateTimeField } from './date-time-field';

export interface MessageToolsProps {
  /** Messages the tools act on: the one open, or the ones selected in the list. */
  targets: readonly Pick<Email, 'id' | 'keywords' | 'mailboxIds'>[];
  onChange: (change: MessageChange) => void;
  onSnooze: (at: Date) => void;
}

function createStyles(theme: NativeTheme) {
  return {
    row: { flexDirection: 'row', alignItems: 'flex-end', gap: theme.space[2], padding: theme.space[2] },
    custom: { gap: theme.space[2], paddingHorizontal: theme.space[3] },
  } as const;
}

/** Snoozing, categories, follow-up and pinning of messages, the same keywords the webmail uses. */
export function MessageTools({ targets, onChange, onSnooze }: MessageToolsProps) {
  const styles = useStyles(createStyles);
  const { translator } = useUi();
  const { categories } = useAccount();
  const t = translator.t;
  const [custom, setCustom] = useState<Date | null>(null);
  const pinned = targets.length > 0 && targets.every((target) => target.keywords[PINNED_KEYWORD]);
  const flagged = targets.some((target) => dueDates(target.keywords).length > 0);
  const labels: Record<string, string> = {
    later: t('tools.snoozeLater'),
    tomorrow: t('tools.snoozeTomorrow'),
    weekend: t('tools.snoozeWeekend'),
    nextWeek: t('tools.snoozeNextWeek'),
  };
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const ymd = (date: Date) =>
    `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  return (
    <View>
      <ScrollView horizontal style={{ flexGrow: 0 }} contentContainerStyle={styles.row}>
        <Button
          title={pinned ? t('tools.unpin') : t('tools.pin')}
          size="sm"
          variant={pinned ? 'primary' : 'secondary'}
          onPress={() => {
            onChange(togglePinned(targets));
          }}
        />
        {snoozeChoices(new Date()).map((choice) => (
          <Button
            key={choice.id}
            title={`${t('tools.snooze')}: ${labels[choice.id] ?? choice.id}`}
            size="sm"
            onPress={() => {
              onSnooze(choice.at);
            }}
          />
        ))}
        <Button
          title={t('tools.snoozeCustom')}
          size="sm"
          onPress={() => {
            setCustom(custom ? null : new Date(Date.now() + 3_600_000));
          }}
        />
        <Button
          title={t('tools.followUp')}
          size="sm"
          onPress={() => {
            onChange(followUpChange(targets, ymd(tomorrow)));
          }}
        />
        {flagged ? (
          <Button
            title={t('tools.followUpClear')}
            size="sm"
            variant="ghost"
            onPress={() => {
              onChange(followUpChange(targets, null));
            }}
          />
        ) : null}
      </ScrollView>
      {custom ? (
        <View style={styles.custom}>
          <DateTimeField label={t('tools.snoozeUntil')} value={custom} onChange={setCustom} />
          <Button
            title={t('tools.snooze')}
            size="sm"
            variant="primary"
            disabled={custom <= new Date()}
            onPress={() => {
              onSnooze(custom);
              setCustom(null);
            }}
          />
        </View>
      ) : null}
      <ScrollView horizontal style={{ flexGrow: 0 }} contentContainerStyle={styles.row}>
        {categories.map((category) => (
          <Chip
            key={category.id}
            title={category.name}
            selected={
              targets.length > 0 && targets.every((target) => target.keywords[categoryKeyword(category.id)])
            }
            onPress={() => {
              onChange(toggleCategory(targets, category.id));
            }}
          />
        ))}
      </ScrollView>
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
