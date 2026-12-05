// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/contacts/duplicates-dialog.tsx
// Responsibility:   Implements duplicates-dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { displayName, type DuplicateGroup } from '@nexus-mail/domain';
import type { ContactCard } from '@nexus-mail/jmap-client';
import { useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { Dialog } from '../dialog';

export interface DuplicatesDialogProps {
  t: Record<MessageKey, string>;
  groups: readonly DuplicateGroup[];
  cards: readonly ContactCard[];
  onMerge: (primaryId: string, otherIds: string[]) => Promise<void>;
  onClose: () => void;
}

/** Cards that look like one person, group by group: pick the card to keep and merge the rest into it. */
export function DuplicatesDialog({ t, groups, cards, onMerge, onClose }: DuplicatesDialogProps) {
  const [keep, setKeep] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const byId = new Map(cards.map((card) => [card.id, card]));

  return (
    <Dialog title={t.duplicatesTitle} closeLabel={t.close} onClose={onClose} wide>
      {groups.length === 0 ? (
        <p className="text-muted">{t.duplicatesNone}</p>
      ) : (
        <p className="text-muted">{t.duplicatesIntro}</p>
      )}
      {groups.map((group, index) => {
        const chosen = keep[index] ?? group.ids[0] ?? '';
        return (
          <section
            key={group.ids.join('|')}
            className="flex flex-col gap-2 rounded-lg border border-line p-3"
          >
            <p className="text-xs text-muted">
              {group.reasons.map((reason) => t[`duplicateReason_${reason}` as MessageKey]).join(', ')}
            </p>
            <fieldset className="flex flex-col gap-1">
              <legend className="sr-only">{t.duplicatesKeep}</legend>
              {group.ids.map((id) => {
                const card = byId.get(id);
                if (!card) return null;
                return (
                  <label key={id} className="flex items-start gap-2 rounded-lg px-2 py-1 hover:bg-hover">
                    <input
                      type="radio"
                      name={`keep-${String(index)}`}
                      checked={chosen === id}
                      onChange={() => {
                        setKeep({ ...keep, [index]: id });
                      }}
                    />
                    <span className="min-w-0">
                      <span className="block font-medium">{displayName(card)}</span>
                      <span className="block truncate text-xs text-muted">
                        {[
                          ...Object.values(card.emails ?? {}).map((entry) => entry.address),
                          ...Object.values(card.phones ?? {}).map((entry) => entry.number),
                        ].join(', ')}
                      </span>
                    </span>
                  </label>
                );
              })}
            </fieldset>
            <button
              type="button"
              disabled={busy}
              className="self-end rounded-xl bg-accent px-4 py-1.5 font-semibold text-on-accent"
              onClick={() => {
                setBusy(true);
                setProblem(null);
                onMerge(
                  chosen,
                  group.ids.filter((id) => id !== chosen),
                ).then(
                  () => {
                    setBusy(false);
                  },
                  () => {
                    setProblem(t.saveFailed);
                    setBusy(false);
                  },
                );
              }}
            >
              {t.duplicatesMerge}
            </button>
          </section>
        );
      })}
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
