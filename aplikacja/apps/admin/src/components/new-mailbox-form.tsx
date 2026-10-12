'use client';

import { Button, Input, Select } from '@nexus-mail/design-system/web';
import { useRef, useState } from 'react';
import { AdminError, type Domain } from '../client/admin-client';
import { cardClass, type SavingPanelProps } from './panel';
import { useResource } from './resource';

/** What is known about the account whose address was typed. */
type Lookup =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'found'; id: string }
  | { status: 'disabled' }
  | { status: 'missing' }
  | { status: 'invalid' }
  | { status: 'failed' };

/**
 * A mailbox for a Nexus account in a verified domain of the organization. The account is found by its
 * e-mail address (`admin-api` answers with the account's identifier); nobody types an identifier.
 */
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
  const [email, setEmail] = useState('');
  const [account, setAccount] = useState<Lookup>({ status: 'idle' });
  const [localPart, setLocalPart] = useState('');
  const [domain, setDomain] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [creating, setCreating] = useState(false);
  const asked = useRef('');
  const chosen = domain || verified[0]?.name || '';

  function find() {
    const address = email.trim().toLowerCase();
    if (!address) return;
    asked.current = address;
    setAccount({ status: 'searching' });
    client.lookupAccount(organization, address).then(
      (found) => {
        if (asked.current !== address) return;
        setAccount(found.status === 'active' ? { status: 'found', id: found.id } : { status: 'disabled' });
      },
      (error: unknown) => {
        if (asked.current !== address) return;
        if (error instanceof AdminError && error.status === 404) setAccount({ status: 'missing' });
        else if (error instanceof AdminError && error.status === 400) setAccount({ status: 'invalid' });
        else {
          setAccount({ status: 'failed' });
          if (error instanceof AdminError && error.forbidden) onError(error);
        }
      },
    );
  }

  function create(owner: string) {
    if (creating) return;
    setCreating(true);
    client
      .createMailbox(organization, owner, {
        localPart: localPart.trim().toLowerCase(),
        domain: chosen,
        ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
      })
      .then(
        () => {
          setLocalPart('');
          setDisplayName('');
          onSaved();
          onCreated(owner);
        },
        (error: unknown) => {
          onError(error);
        },
      )
      .finally(() => {
        setCreating(false);
      });
  }

  const message: { text: string; tone: 'info' | 'bad' } | null = (
    {
      idle: null,
      searching: { text: t.accountSearching, tone: 'info' },
      found: { text: t.accountFound, tone: 'info' },
      disabled: { text: t.accountDisabled, tone: 'bad' },
      missing: { text: t.accountNotFound, tone: 'bad' },
      invalid: { text: t.accountInvalid, tone: 'bad' },
      failed: { text: t.accountError, tone: 'bad' },
    } as const
  )[account.status];

  return (
    <form
      aria-label={t.newMailbox}
      className={cardClass}
      onSubmit={(event) => {
        event.preventDefault();
        if (account.status === 'found') create(account.id);
        else find();
      }}
    >
      <h2 className="text-lg font-semibold">{t.newMailbox}</h2>
      <div className="flex flex-wrap items-end gap-3">
        <Input
          className="min-w-72 flex-1"
          label={t.accountEmail}
          type="email"
          required
          autoComplete="off"
          value={email}
          onChange={(event) => {
            asked.current = '';
            setEmail(event.target.value);
            setAccount({ status: 'idle' });
          }}
        />
        <Button
          loading={account.status === 'searching'}
          disabled={!email.trim() || account.status === 'found'}
          onClick={find}
        >
          {t.accountFind}
        </Button>
      </div>
      {message ? (
        <p role={message.tone === 'bad' ? 'alert' : 'status'} className={message.tone === 'bad' ? 'text-danger' : 'text-muted'}>
          {message.text}
        </p>
      ) : null}
      <div className="flex flex-wrap items-end gap-3">
        <Input
          label={t.localPart}
          required
          value={localPart}
          onChange={(event) => {
            setLocalPart(event.target.value);
          }}
        />
        <Select
          label={t.domain}
          value={chosen}
          options={verified.map((entry) => ({ value: entry.name, label: entry.name }))}
          onChange={(event) => {
            setDomain(event.target.value);
          }}
        />
        <Input
          label={t.displayName}
          value={displayName}
          onChange={(event) => {
            setDisplayName(event.target.value);
          }}
        />
        <Button
          type="submit"
          variant="primary"
          loading={creating}
          disabled={!chosen || account.status !== 'found'}
        >
          {t.createMailbox}
        </Button>
      </div>
    </form>
  );
}
