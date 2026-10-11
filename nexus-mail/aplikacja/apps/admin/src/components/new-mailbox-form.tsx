'use client';

import { useState } from 'react';
import type { Domain } from '../client/admin-client';
import { cardClass, inputClass, primaryButtonClass, type SavingPanelProps } from './panel';
import { useResource } from './resource';

/** A mailbox for a Nexus account in a verified domain of the organization. */
export function NewMailboxForm({
  client,
  organization,
  t,
  onError,
  onSaved,
  onCreated,
}: SavingPanelProps & { onCreated: (userId: string) => void }) {
  const { state } = useResource(() => client.domains(organization), [client, organization], onError);
  const verified: Domain[] = state.status === 'ready' ? state.data.filter((domain) => domain.verified) : [];
  const [accountId, setAccountId] = useState('');
  const [localPart, setLocalPart] = useState('');
  const [domain, setDomain] = useState('');
  const [displayName, setDisplayName] = useState('');
  const chosen = domain || verified[0]?.name || '';
  return (
    <form
      aria-label={t.newMailbox}
      className={cardClass}
      onSubmit={(event) => {
        event.preventDefault();
        const owner = accountId.trim().toLowerCase();
        client
          .createMailbox(organization, owner, {
            localPart: localPart.trim().toLowerCase(),
            domain: chosen,
            ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
          })
          .then(() => {
            setLocalPart('');
            setDisplayName('');
            onSaved();
            onCreated(owner);
          }, onError);
      }}
    >
      <h2 className="text-lg font-semibold">{t.newMailbox}</h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-72 flex-1 flex-col gap-1">
          {t.accountId}
          <input
            required
            pattern="[0-9a-fA-F-]{36}"
            className={inputClass}
            value={accountId}
            onChange={(event) => {
              setAccountId(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          {t.localPart}
          <input
            required
            className={inputClass}
            value={localPart}
            onChange={(event) => {
              setLocalPart(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          {t.domain}
          <select
            className={inputClass}
            value={chosen}
            onChange={(event) => {
              setDomain(event.target.value);
            }}
          >
            {verified.map((entry) => (
              <option key={entry.name} value={entry.name}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          {t.displayName}
          <input
            className={inputClass}
            value={displayName}
            onChange={(event) => {
              setDisplayName(event.target.value);
            }}
          />
        </label>
        <button type="submit" className={primaryButtonClass} disabled={!chosen}>
          {t.createMailbox}
        </button>
      </div>
    </form>
  );
}
