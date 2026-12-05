// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/external-accounts-section.tsx
// Responsibility:   Implements external-accounts-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { useCallback, useEffect, useState } from 'react';
import type {
  ExternalAccount,
  ExternalAccountsApi,
  ExternalCapabilities,
} from '../../client/external-accounts';
import type { MessageKey } from '../../i18n/messages';
import { ExternalAccountWizard } from '../external-account-wizard';

export interface ExternalAccountsSectionProps {
  t: Record<MessageKey, string>;
  api: ExternalAccountsApi;
}

const button = 'rounded-lg border border-line px-3 py-1.5 hover:bg-hover disabled:opacity-50';

function Account({
  t,
  api,
  account,
  onChanged,
}: {
  t: Record<MessageKey, string>;
  api: ExternalAccountsApi;
  account: ExternalAccount;
  onChanged: () => void;
}) {
  const [name, setName] = useState(account.displayName);
  const [password, setPassword] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [problem, setProblem] = useState(false);
  const oauth = account.kind === 'gmail' || account.kind === 'microsoft';

  async function run(work: () => Promise<void>) {
    setProblem(false);
    try {
      await work();
      onChanged();
    } catch {
      setProblem(true);
    }
  }

  return (
    <li className="flex flex-col gap-2 rounded-xl border border-line p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{account.email}</span>
        {account.status === 'reauth_required' ? (
          <span role="status" className="text-danger">
            {t.accountNeedsSignIn}
          </span>
        ) : null}
      </div>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim() && name.trim() !== account.displayName) {
            void run(() => api.rename(account.id, name.trim()));
          }
        }}
      >
        <label className="flex flex-col gap-1">
          {t.accountRename}
          <input
            className="rounded-lg border border-line bg-canvas px-3 py-1.5"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </label>
        <button type="submit" className={button}>
          {t.accountSave}
        </button>
      </form>
      {account.status === 'reauth_required' && oauth ? (
        <button
          type="button"
          className={`${button} self-start`}
          onClick={() => {
            void run(async () => {
              window.location.assign(
                await api.startOAuth(account.kind === 'gmail' ? 'google' : 'microsoft', account.email),
              );
            });
          }}
        >
          {t.accountSignInAgain}
        </button>
      ) : null}
      {account.status === 'reauth_required' && !oauth ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (password)
              void run(async () => {
                await api.updatePassword(account.id, password);
                setPassword('');
              });
          }}
        >
          <label className="flex flex-col gap-1">
            {t.accountNewPassword}
            <input
              type="password"
              autoComplete="new-password"
              className="rounded-lg border border-line bg-canvas px-3 py-1.5"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />
          </label>
          <button type="submit" className={button}>
            {t.accountSave}
          </button>
        </form>
      ) : null}
      {confirming ? (
        <div role="alertdialog" aria-label={t.accountRemove} className="flex flex-wrap items-center gap-2">
          <span>{t.accountRemoveConfirm}</span>
          <button
            type="button"
            className={button}
            onClick={() => {
              void run(() => api.remove(account.id));
            }}
          >
            {t.accountRemove}
          </button>
          <button
            type="button"
            className={button}
            onClick={() => {
              setConfirming(false);
            }}
          >
            {t.cancel}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={`${button} self-start`}
          onClick={() => {
            setConfirming(true);
          }}
        >
          {t.accountRemove}
        </button>
      )}
      {problem ? (
        <p role="alert" className="text-danger">
          {t.error}
        </p>
      ) : null}
    </li>
  );
}

/** Accounts at other providers: the list with their state, and the wizard that adds one. */
export function ExternalAccountsSection({ t, api }: ExternalAccountsSectionProps) {
  const [accounts, setAccounts] = useState<ExternalAccount[] | null>(null);
  const [capabilities, setCapabilities] = useState<ExternalCapabilities | null>(null);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState(false);

  const reload = useCallback(() => {
    api.list().then(setAccounts, () => {
      setProblem(true);
    });
  }, [api]);

  useEffect(() => {
    reload();
    api.capabilities().then(setCapabilities, () => {
      setProblem(true);
    });
  }, [api, reload]);

  return (
    <div className="flex flex-col gap-3">
      <p>{t.accountsIntro}</p>
      {problem ? (
        <p role="alert" className="text-danger">
          {t.error}
        </p>
      ) : null}
      {accounts?.length === 0 ? <p className="text-muted">{t.accountsEmpty}</p> : null}
      <ul className="flex flex-col gap-2" aria-label={t.accountsTitle}>
        {(accounts ?? []).map((account) => (
          <Account key={account.id} t={t} api={api} account={account} onChanged={reload} />
        ))}
      </ul>
      {capabilities ? (
        <button
          type="button"
          className="self-start rounded-lg bg-accent px-3 py-2 text-on-accent disabled:opacity-50"
          disabled={!capabilities.enabled}
          onClick={() => {
            setAdding(true);
          }}
        >
          {t.unifiedAddAccount}
        </button>
      ) : null}
      {capabilities && !capabilities.enabled ? <p className="text-muted">{t.wizardUnavailable}</p> : null}
      {adding && capabilities ? (
        <ExternalAccountWizard
          t={t}
          api={api}
          capabilities={capabilities}
          onClose={() => {
            setAdding(false);
          }}
          onAdded={reload}
        />
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
