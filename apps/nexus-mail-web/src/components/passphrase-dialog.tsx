// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/passphrase-dialog.tsx
// Responsibility:   Implements passphrase-dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { ClientTranslator, OwnKey } from '@nexus-mail/client-core';
import { useEffect, useRef, useState } from 'react';
import { setPassphraseHandler } from '../client/crypto';
import { useFocusTrap } from './dialog';

interface Pending {
  key: OwnKey;
  answer: (passphrase: string | null) => void;
}

/**
 * Asks for the passphrase of a key when an operation needs it (ADR-0097). The passphrase goes straight to the
 * encryption service and is not kept here.
 */
export function PassphraseDialog({ translator, cancel }: { translator: ClientTranslator; cancel: string }) {
  const t = translator.t;
  const [pending, setPending] = useState<Pending | null>(null);
  const [value, setValue] = useState('');
  const root = useRef<HTMLDivElement>(null);
  useFocusTrap(root, pending !== null);

  useEffect(() => {
    setPassphraseHandler(
      (key) =>
        new Promise<string | null>((resolve) => {
          setValue('');
          setPending({ key, answer: resolve });
        }),
    );
    return () => {
      setPassphraseHandler(null);
    };
  }, []);

  if (!pending) return null;
  const finish = (passphrase: string | null) => {
    pending.answer(passphrase);
    setPending(null);
    setValue('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        ref={root}
        role="dialog"
        aria-modal="true"
        aria-label={t('crypto.passphrasePrompt', { name: pending.key.emails[0] ?? pending.key.name })}
        tabIndex={-1}
        className="flex w-full max-w-md flex-col gap-3 rounded-2xl border border-line bg-raised p-5 shadow-xl"
        onKeyDown={(event) => {
          if (event.key === 'Escape') finish(null);
        }}
      >
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (value !== '') finish(value);
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="font-semibold">{t('crypto.passphrasePrompt', { name: pending.key.emails[0] ?? pending.key.name })}</span>
            <input
              data-autofocus
              type="password"
              autoComplete="off"
              className="rounded-lg border border-line bg-canvas px-3 py-2"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
              }}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="rounded-lg px-3 py-2 hover:bg-hover"
              onClick={() => {
                finish(null);
              }}
            >
              {cancel}
            </button>
            <button
              type="submit"
              disabled={value === ''}
              className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent disabled:opacity-50"
            >
              {t('crypto.unlock')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
