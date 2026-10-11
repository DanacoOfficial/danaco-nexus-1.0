'use client';

import { useState } from 'react';
import type { SharedMailbox, SharedRights } from '../client/admin-client';
import { ConfirmButton } from './confirm-button';
import { buttonClass, cardClass, inputClass, primaryButtonClass, type SavingPanelProps } from './panel';
import { ResourceView, useResource } from './resource';

const RIGHTS_LABELS = { read: 'sharedRead', 'read-send': 'sharedReadSend' } as const;

interface Grant {
  address: string;
  rights: SharedRights;
}

/**
 * Shared mailboxes of the organization (ADR-0030): created in a verified domain of the organization,
 * used by its users with read, or read and send, access. Deleting one keeps its address reserved.
 */
export function SharedMailboxesPanel({ client, organization, t, onError, onSaved }: SavingPanelProps) {
  const { state, reload } = useResource(
    () => client.sharedMailboxes(organization),
    [client, organization],
    onError,
  );
  const [localPart, setLocalPart] = useState('');
  const [domain, setDomain] = useState('');
  const [grants, setGrants] = useState<Record<string, Grant>>({});
  const act = (action: Promise<unknown>, after?: () => void) => {
    action.then(() => {
      after?.();
      onSaved();
      reload();
    }, onError);
  };
  const grant = (id: string): Grant => grants[id] ?? { address: '', rights: 'read' };
  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          act(
            client.createSharedMailbox(organization, {
              localPart: localPart.trim().toLowerCase(),
              domain: domain.trim().toLowerCase(),
            }),
            () => {
              setLocalPart('');
            },
          );
        }}
      >
        <label className="flex flex-col gap-1">
          {t.sharedLocalPart}
          <input
            className={inputClass}
            value={localPart}
            required
            onChange={(event) => {
              setLocalPart(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          {t.sharedDomain}
          <input
            className={inputClass}
            value={domain}
            required
            onChange={(event) => {
              setDomain(event.target.value);
            }}
          />
        </label>
        <button type="submit" className={primaryButtonClass}>
          {t.sharedCreate}
        </button>
      </form>
      <ResourceView state={state} t={t} onRetry={reload}>
        {(mailboxes: SharedMailbox[]) => (
          <>
            {mailboxes.length === 0 ? <p className="text-muted">{t.empty}</p> : null}
            {mailboxes.map((mailbox) => (
              <section key={mailbox.id} aria-label={mailbox.address} className={cardClass}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="break-all font-semibold">{mailbox.address}</h2>
                  <ConfirmButton
                    t={t}
                    label={t.sharedDelete}
                    title={t.confirmSharedTitle}
                    confirmLabel={t.confirmSharedAction}
                    target={mailbox.address}
                    onConfirm={() => {
                      act(client.deleteSharedMailbox(organization, mailbox.id));
                    }}
                  />
                </div>
                {mailbox.members.length === 0 ? <p className="text-muted">{t.sharedNoMembers}</p> : null}
                <ul className="flex flex-col gap-1">
                  {mailbox.members.map((entry) => (
                    <li key={entry.mailboxId} className="flex flex-wrap items-center gap-3">
                      <span className="break-all">{entry.address}</span>
                      <span className="text-muted">{t[RIGHTS_LABELS[entry.rights]]}</span>
                      <ConfirmButton
                        t={t}
                        label={t.sharedRevoke}
                        title={t.confirmAccessTitle}
                        target={entry.address}
                        onConfirm={() => {
                          act(client.revokeSharedMailbox(organization, mailbox.id, entry.mailboxId));
                        }}
                      />
                    </li>
                  ))}
                </ul>
                <form
                  className="flex flex-wrap items-end gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const draft = grant(mailbox.id);
                    act(
                      client.grantSharedMailbox(
                        organization,
                        mailbox.id,
                        draft.address.trim().toLowerCase(),
                        draft.rights,
                      ),
                      () => {
                        setGrants((current) => ({ ...current, [mailbox.id]: { ...draft, address: '' } }));
                      },
                    );
                  }}
                >
                  <label className="flex flex-col gap-1">
                    {t.sharedMember}
                    <input
                      className={inputClass}
                      type="email"
                      required
                      value={grant(mailbox.id).address}
                      onChange={(event) => {
                        const address = event.target.value;
                        setGrants((current) => ({
                          ...current,
                          [mailbox.id]: { ...grant(mailbox.id), address },
                        }));
                      }}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    {t.sharedRights}
                    <select
                      className={inputClass}
                      value={grant(mailbox.id).rights}
                      onChange={(event) => {
                        const rights = event.target.value as SharedRights;
                        setGrants((current) => ({
                          ...current,
                          [mailbox.id]: { ...grant(mailbox.id), rights },
                        }));
                      }}
                    >
                      <option value="read">{t.sharedRead}</option>
                      <option value="read-send">{t.sharedReadSend}</option>
                    </select>
                  </label>
                  <button type="submit" className={buttonClass}>
                    {t.sharedGrant}
                  </button>
                </form>
              </section>
            ))}
          </>
        )}
      </ResourceView>
    </div>
  );
}
