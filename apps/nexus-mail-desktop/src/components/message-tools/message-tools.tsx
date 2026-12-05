// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/message-tools/message-tools.tsx
// Responsibility:   Implements message-tools.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Button, Chip, Input, Select } from '@nexus-mail/design-system/web';
import {
  followUpChange,
  type MessageChange,
  toggleCategory,
  togglePinned,
} from '@nexus-mail/client-core';
import { categoryKeyword, dueDates, PINNED_KEYWORD, snoozeChoices } from '@nexus-mail/domain';
import type { Email } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import './message-tools.css';

export interface MessageToolsProps {
  /** Messages the tools act on: the one open, or the ones selected in the list. */
  targets: readonly Pick<Email, 'id' | 'keywords' | 'mailboxIds'>[];
  onChange: (change: MessageChange) => void;
  onSnooze: (at: Date) => void;
}

/** Snoozing, categories, follow-up and pinning of messages, the same keywords the webmail uses. */
export function MessageTools({ targets, onChange, onSnooze }: MessageToolsProps) {
  const { translator, categories } = useApp();
  const t = translator.t;
  const [custom, setCustom] = useState('');
  const [due, setDue] = useState('');
  const pinned = targets.length > 0 && targets.every((target) => target.keywords[PINNED_KEYWORD]);
  const flagged = targets.some((target) => dueDates(target.keywords).length > 0);
  const choices = snoozeChoices(new Date());
  const labels: Record<string, string> = {
    later: t('tools.snoozeLater'),
    tomorrow: t('tools.snoozeTomorrow'),
    weekend: t('tools.snoozeWeekend'),
    nextWeek: t('tools.snoozeNextWeek'),
  };

  return (
    <div className="message-tools" role="group" aria-label={t('mail.moreActions')}>
      <Button
        size="sm"
        variant={pinned ? 'primary' : 'secondary'}
        onClick={() => {
          onChange(togglePinned(targets));
        }}
      >
        {pinned ? t('tools.unpin') : t('tools.pin')}
      </Button>
      <Select
        label={t('tools.snooze')}
        value=""
        placeholder={t('tools.snooze')}
        options={choices.map((choice) => ({ value: choice.id, label: labels[choice.id] ?? choice.id }))}
        onChange={(event) => {
          const choice = choices.find((entry) => entry.id === event.target.value);
          if (choice) onSnooze(choice.at);
        }}
      />
      <div className="message-tools-custom">
        <Input
          label={t('tools.snoozeCustom')}
          type="datetime-local"
          value={custom}
          onChange={(event) => {
            setCustom(event.target.value);
          }}
        />
        <Button
          size="sm"
          disabled={custom === '' || new Date(custom) <= new Date()}
          onClick={() => {
            onSnooze(new Date(custom));
            setCustom('');
          }}
        >
          {t('tools.snoozeUntil')}
        </Button>
      </div>
      <div className="message-tools-followup">
        <Input
          label={t('tools.followUpDate')}
          type="date"
          value={due}
          onChange={(event) => {
            setDue(event.target.value);
            if (event.target.value) onChange(followUpChange(targets, event.target.value));
          }}
        />
        {flagged ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setDue('');
              onChange(followUpChange(targets, null));
            }}
          >
            {t('tools.followUpClear')}
          </Button>
        ) : null}
      </div>
      <div className="message-tools-categories" role="group" aria-label={t('tools.categories')}>
        {categories.length === 0 ? (
          <span className="message-tools-hint">{t('tools.noCategories')}</span>
        ) : (
          categories.map((category) => (
            <Chip
              key={category.id}
              selected={
                targets.length > 0 &&
                targets.every((target) => target.keywords[categoryKeyword(category.id)])
              }
              onSelectedChange={() => {
                onChange(toggleCategory(targets, category.id));
              }}
            >
              {category.name}
            </Chip>
          ))
        )}
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
