// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/contacts/group-dialog.tsx
// Responsibility:   Implements group-dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { displayName } from '@nexus-mail/domain';
import type { ContactCard } from '@nexus-mail/jmap-client';
import { useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { Dialog } from '../dialog';

export interface GroupDialogProps {
  t: Record<MessageKey, string>;
  group: ContactCard | null;
  people: readonly ContactCard[];
  onSave: (name: string, memberUids: string[]) => Promise<void>;
  onDelete: (group: ContactCard) => Promise<void>;
  onClose: () => void;
}

/** A group (distribution list): its name and the contacts that belong to it. */
export function GroupDialog({ t, group, people, onSave, onDelete, onClose }: GroupDialogProps) {
  const [name, setName] = useState(group?.name?.full ?? '');
  const [members, setMembers] = useState<ReadonlySet<string>>(new Set(Object.keys(group?.members ?? {})));
  const [filter, setFilter] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const shown = people.filter(
    (card) => card.uid && displayName(card).toLowerCase().includes(filter.toLowerCase()),
  );
  const fail = () => {
    setProblem(t.saveFailed);
  };

  return (
    <Dialog title={group ? t.groupEdit : t.groupNew} closeLabel={t.close} onClose={onClose}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) {
            setProblem(t.groupNameMissing);
            return;
          }
          onSave(name.trim(), [...members]).then(onClose, fail);
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.groupName}</span>
          <input
            data-autofocus
            className="rounded-lg border border-line bg-canvas px-3 py-2"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </label>
        <input
          type="search"
          aria-label={t.search}
          placeholder={t.search}
          className="rounded-lg border border-line bg-canvas px-3 py-2"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value);
          }}
        />
        <ul className="max-h-64 overflow-y-auto rounded-lg border border-line">
          {shown.map((card) => (
            <li key={card.id}>
              <label className="flex items-center gap-2 px-3 py-1.5 hover:bg-hover">
                <input
                  type="checkbox"
                  checked={members.has(card.uid ?? '')}
                  onChange={(event) => {
                    const next = new Set(members);
                    if (event.target.checked) next.add(card.uid ?? '');
                    else next.delete(card.uid ?? '');
                    setMembers(next);
                  }}
                />
                {displayName(card)}
              </label>
            </li>
          ))}
        </ul>
        {problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : null}
        <div className="flex justify-between gap-2">
          {group ? (
            <button
              type="button"
              className="rounded-lg px-4 py-2 text-danger hover:bg-hover"
              onClick={() => {
                onDelete(group).then(onClose, fail);
              }}
            >
              {t.delete}
            </button>
          ) : (
            <span />
          )}
          <span className="flex gap-2">
            <button type="button" className="rounded-lg px-4 py-2 hover:bg-hover" onClick={onClose}>
              {t.cancel}
            </button>
            <button type="submit" className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent">
              {t.save}
            </button>
          </span>
        </div>
      </form>
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
