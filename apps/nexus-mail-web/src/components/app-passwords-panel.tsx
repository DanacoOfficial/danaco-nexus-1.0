// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/app-passwords-panel.tsx
// Responsibility:   Implements app-passwords-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { AppPassword, AppPasswordsApi } from '@nexus-mail/jmap-client';
import { useCallback, useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { panelFrame } from './panel-frame';

export interface AppPasswordsPanelProps {
  t: Record<MessageKey, string>;
  api: Pick<AppPasswordsApi, 'list' | 'create' | 'revoke'>;
  /** The sign-in name other clients use together with an app password. */
  username: string;
  onClose: () => void;
  /** A page of the app instead of a floating window. */
  embedded?: boolean;
}

/**
 * App passwords for mail clients without OpenID Connect (Thunderbird, Apple Mail, phones over IMAP):
 * one per client, shown once when created and revocable at any time.
 */
export function AppPasswordsPanel({ t, api, username, onClose, embedded }: AppPasswordsPanelProps) {
  const [passwords, setPasswords] = useState<AppPassword[] | null>(null);
  const [description, setDescription] = useState('');
  const [secret, setSecret] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(() => {
    api.list().then(setPasswords, () => {
      setProblem(t.error);
    });
  }, [api, t.error]);
  useEffect(load, [load]);

  return (
    <section
      aria-labelledby="nm-app-passwords-title"
      {...panelFrame(
        embedded,
        'nm-enter fixed top-16 right-6 flex max-h-[80vh] w-[min(520px,calc(100vw-2rem))] flex-col gap-3 overflow-auto rounded-2xl border border-line bg-raised p-5 shadow-xl',
      )}
    >
      <h2 id="nm-app-passwords-title" className="text-lg font-semibold">
        {t.appPasswords}
      </h2>
      <p className="text-muted">{t.appPasswordsIntro}</p>
      {passwords === null && !problem ? <p className="text-muted">{t.loading}</p> : null}
      <ul className="flex flex-col gap-2">
        {(passwords ?? []).map((entry) => (
          <li
            key={entry.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2"
          >
            <span>
              {entry.description || t.appPasswordUnnamed}
              {entry.createdAt ? <span className="text-muted"> · {entry.createdAt.slice(0, 10)}</span> : null}
            </span>
            <button
              type="button"
              className="text-danger"
              aria-label={`${t.revoke} ${entry.description || t.appPasswordUnnamed}`}
              onClick={() => {
                api.revoke(entry.id).then(load, () => {
                  setProblem(t.saveFailed);
                });
              }}
            >
              {t.revoke}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!description.trim()) return;
          api.create(description).then(
            (created) => {
              setSecret(created.secret);
              setDescription('');
              setProblem(null);
              load();
            },
            () => {
              setProblem(t.saveFailed);
            },
          );
        }}
      >
        <input
          aria-label={t.appPasswordName}
          placeholder={t.appPasswordName}
          className="flex-1 rounded-lg border border-line bg-canvas px-3 py-2"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
          }}
        />
        <button type="submit" className="rounded-lg bg-accent px-3 py-2 text-on-accent">
          {t.appPasswordCreate}
        </button>
      </form>
      {secret ? (
        <div role="status" className="flex flex-col gap-1 rounded-lg bg-subtle p-3">
          <span>{t.appPasswordOnce}</span>
          <span>
            {t.appPasswordUser}: <code>{username}</code>
          </span>
          <code data-testid="app-password-secret" className="select-all font-mono text-lg">
            {secret}
          </code>
        </div>
      ) : null}
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
      <button type="button" className="self-end rounded-lg px-3 py-1 hover:bg-hover" onClick={onClose}>
        {t.close}
      </button>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
