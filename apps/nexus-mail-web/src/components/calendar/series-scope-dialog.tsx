// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/series-scope-dialog.tsx
// Responsibility:   Implements series-scope-dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { useState } from 'react';
import type { SeriesScope } from '@nexus-mail/client-core';
import type { MessageKey } from '../../i18n/messages';
import { Dialog } from '../dialog';

export interface SeriesScopeDialogProps {
  t: Record<MessageKey, string>;
  action: 'edit' | 'delete';
  /** The first occurrence has no "this and the following": it is the whole series. */
  first: boolean;
  onChoose: (scope: SeriesScope) => void;
  onClose: () => void;
}

const SCOPES: readonly SeriesScope[] = ['this', 'following', 'all'];

/** Asks which part of a repeating event a change or removal applies to. */
export function SeriesScopeDialog({ t, action, first, onChoose, onClose }: SeriesScopeDialogProps) {
  const [scope, setScope] = useState<SeriesScope>('this');
  const choices = SCOPES.filter((entry) => !(first && entry === 'following'));
  return (
    <Dialog
      title={action === 'edit' ? t.seriesEditTitle : t.seriesDeleteTitle}
      closeLabel={t.close}
      onClose={onClose}
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          onChoose(scope);
        }}
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">{t.seriesScope}</legend>
          {choices.map((entry) => (
            <label key={entry} className="flex items-center gap-2">
              <input
                type="radio"
                name="series-scope"
                checked={scope === entry}
                onChange={() => {
                  setScope(entry);
                }}
              />
              {t[`seriesScope_${entry}` as MessageKey]}
            </label>
          ))}
        </fieldset>
        <div className="flex justify-end gap-2">
          <button type="button" className="rounded-lg px-4 py-2 hover:bg-hover" onClick={onClose}>
            {t.cancel}
          </button>
          <button
            type="submit"
            data-autofocus
            className={`rounded-xl px-4 py-2 font-semibold ${action === 'delete' ? 'bg-danger text-white' : 'bg-accent text-on-accent'}`}
          >
            {action === 'delete' ? t.delete : t.save}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
