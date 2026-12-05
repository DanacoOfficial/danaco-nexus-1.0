// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/delegation-section.tsx
// Responsibility:   Implements delegation-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { type Delegate, type DelegateAccess, SharingUnavailableError } from '@nexus-mail/jmap-client';
import { useCallback, useEffect, useState } from 'react';
import type { SettingsContext } from './context';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

/** Delegation: people who may read the mailbox, or read it and send mail as its owner (JMAP Sharing). */
export function DelegationSection({ t, sharing }: SettingsContext) {
  const [delegates, setDelegates] = useState<Delegate[] | null>(null);
  const [email, setEmail] = useState('');
  const [access, setAccess] = useState<DelegateAccess>('read');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    sharing?.delegates().then(setDelegates, (error: unknown) => {
      setProblem(error instanceof SharingUnavailableError ? t.delegationNoSharing : t.error);
    });
  }, [sharing, t.error, t.delegationNoSharing]);
  useEffect(load, [load]);

  if (!sharing) return <p className="text-muted">{t.delegationUnavailable}</p>;

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setProblem(null);
    try {
      await action();
      load();
    } catch (error) {
      setProblem(error instanceof SharingUnavailableError ? t.delegationNoSharing : t.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted">{t.delegationIntro}</p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            const person = await sharing.findPrincipal(email.trim());
            if (!person) {
              setProblem(t.delegateNotFound);
              return;
            }
            await sharing.share(person.id, access);
            setEmail('');
          });
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.delegateAddress}</span>
          <input
            type="email"
            required
            className={field}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.delegateAccess}</span>
          <select
            className={field}
            value={access}
            onChange={(event) => {
              setAccess(event.target.value as DelegateAccess);
            }}
          >
            <option value="read">{t.accessRead}</option>
            <option value="read-send">{t.accessReadSend}</option>
          </select>
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent disabled:opacity-50"
        >
          {t.delegateAdd}
        </button>
      </form>
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
      {delegates === null && !problem ? (
        <p role="status" className="text-muted">
          {t.loading}
        </p>
      ) : null}
      {delegates?.length === 0 ? <p className="text-muted">{t.noDelegates}</p> : null}
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
        {(delegates ?? []).map((delegate) => (
          <li key={delegate.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
            <span className="min-w-0 flex-1 truncate">
              {delegate.name} <span className="text-muted">{delegate.email}</span>
            </span>
            <span>{delegate.access === 'read-send' ? t.accessReadSend : t.accessRead}</span>
            <button
              type="button"
              disabled={busy}
              className="rounded-lg px-3 py-1 text-accent hover:bg-hover"
              onClick={() => void run(() => sharing.share(delegate.id, delegate.access))}
            >
              {t.delegateRefresh}
              <span className="nm-sr-only"> {delegate.email}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              className="rounded-lg px-3 py-1 text-danger hover:bg-hover"
              onClick={() => void run(() => sharing.share(delegate.id, null))}
            >
              {t.delegateRemove}
              <span className="nm-sr-only"> {delegate.email}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-muted">{t.delegationNewFolders}</p>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
