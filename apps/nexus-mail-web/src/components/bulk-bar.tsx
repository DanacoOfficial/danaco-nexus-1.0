// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/bulk-bar.tsx
// Responsibility:   Implements bulk-bar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { snoozeChoices } from '@nexus-mail/domain';
import type { Category, Mailbox } from '@nexus-mail/jmap-client';
import { mailboxPath, mailboxTree } from '../client/mail-state';
import type { MessageKey } from '../i18n/messages';
import { categoryColor } from './category-chip';
import { MenuButton } from './menu-button';

export interface BulkActions {
  selectAll: () => void;
  selectAllInFolder: () => void;
  clear: () => void;
  archive: () => void;
  remove: () => void;
  spam: () => void;
  moveTo: (mailboxId: string) => void;
  markRead: (read: boolean) => void;
  flag: () => void;
  pin: () => void;
  toggleCategory: (id: string) => void;
  snooze: (at: Date) => void;
}

export interface BulkBarProps {
  t: Record<MessageKey, string>;
  /** Selected messages, rows loaded, and messages in the whole list. */
  selected: number;
  loaded: number;
  total: number;
  selectMode: boolean;
  onSelectMode: (on: boolean) => void;
  mailboxes: readonly Mailbox[];
  categories: readonly Category[];
  now: Date;
  locale: string;
  actions: BulkActions;
}

/** Above the list: select all and select mode, and — with a selection — actions for all selected messages. */
export function BulkBar({
  t,
  selected,
  loaded,
  total,
  selectMode,
  onSelectMode,
  mailboxes,
  categories,
  now,
  locale,
  actions,
}: BulkBarProps) {
  const button = 'rounded-lg px-2 py-1 hover:bg-hover';
  const everything = selected > 0 && selected >= loaded;
  return (
    <div
      className="flex flex-wrap items-center gap-1 border-b border-line px-3 py-2"
      role="toolbar"
      aria-label={t.bulkActions}
    >
      <label className="flex items-center gap-2 px-1">
        <input
          type="checkbox"
          checked={everything}
          disabled={loaded === 0}
          onChange={(event) => {
            if (event.target.checked) actions.selectAll();
            else actions.clear();
          }}
        />
        <span className="nm-sr-only">{t.selectAll}</span>
      </label>
      <button
        type="button"
        className={button}
        aria-pressed={selectMode}
        onClick={() => {
          onSelectMode(!selectMode);
        }}
      >
        {t.selectMode}
      </button>
      {selected > 0 ? (
        <>
          <span role="status" className="px-1 font-semibold">
            {t.selectedCount.replace('{count}', String(selected))}
          </span>
          <button type="button" className={button} onClick={actions.archive}>
            {t.archive}
          </button>
          <button type="button" className={button} onClick={actions.remove}>
            {t.delete}
          </button>
          <button type="button" className={button} onClick={actions.spam}>
            {t.spam}
          </button>
          <MenuButton
            label={t.moveTo}
            items={mailboxTree(mailboxes, true).map(({ mailbox }) => ({
              id: mailbox.id,
              label: mailboxPath(mailboxes, mailbox),
              disabled: !mailbox.myRights.mayAddItems,
            }))}
            onSelect={actions.moveTo}
          />
          {categories.length > 0 ? (
            <MenuButton
              label={t.categories}
              items={categories.map((category) => ({
                id: category.id,
                label: category.name,
                swatch: categoryColor(category),
              }))}
              onSelect={actions.toggleCategory}
            />
          ) : null}
          <button
            type="button"
            className={button}
            onClick={() => {
              actions.markRead(true);
            }}
          >
            {t.markRead}
          </button>
          <button
            type="button"
            className={button}
            onClick={() => {
              actions.markRead(false);
            }}
          >
            {t.markUnread}
          </button>
          <button type="button" className={button} onClick={actions.flag}>
            {t.flag}
          </button>
          <button type="button" className={button} onClick={actions.pin}>
            {t.pin}
          </button>
          <MenuButton
            label={t.snooze}
            items={snoozeChoices(now).map((choice) => ({
              id: choice.id,
              label: `${t[`snooze_${choice.id}` as MessageKey]} (${choice.at.toLocaleString(locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' })})`,
            }))}
            onSelect={(id) => {
              const choice = snoozeChoices(now).find((entry) => entry.id === id);
              if (choice) actions.snooze(choice.at);
            }}
          />
          {everything && total > loaded ? (
            <button type="button" className={`${button} text-accent`} onClick={actions.selectAllInFolder}>
              {t.selectWholeFolder.replace('{count}', String(total))}
            </button>
          ) : null}
          <button type="button" className={button} onClick={actions.clear}>
            {t.clearSelection}
          </button>
        </>
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
