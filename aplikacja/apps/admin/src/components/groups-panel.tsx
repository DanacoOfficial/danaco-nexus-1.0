'use client';

import { useState } from 'react';
import type { Group } from '../client/admin-client';
import { ConfirmButton } from './confirm-button';
import { buttonClass, cardClass, inputClass, type PanelProps } from './panel';
import { ResourceView, useResource } from './resource';

const lines = (text: string) =>
  text
    .split(/[\s,;]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);

/** Groups (distribution lists) of one domain: create with members, change members, delete. */
export function GroupsPanel({ client, organization, domain, t, onError }: PanelProps & { domain: string }) {
  const { state, reload } = useResource(
    () => client.groups(organization, domain),
    [client, organization, domain],
    onError,
  );
  const [localPart, setLocalPart] = useState('');
  const [members, setMembers] = useState('');
  const [edits, setEdits] = useState<Record<string, string>>({});
  const act = (action: Promise<unknown>, after?: () => void) => {
    action.then(() => {
      after?.();
      reload();
    }, onError);
  };
  return (
    <section aria-label={`${t.groups} ${domain}`} className={cardClass}>
      <h2 className="text-lg font-semibold">
        {t.groups} {domain}
      </h2>
      <ResourceView state={state} t={t} onRetry={reload}>
        {(groups: Group[]) => (
          <>
            {groups.length === 0 ? <p className="text-muted">{t.groupsEmpty}</p> : null}
            <ul className="flex flex-col gap-2">
              {groups.map((group) => (
                <li key={group.id} className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{group.address}</span>
                  <input
                    aria-label={`${t.members} ${group.address}`}
                    className={`${inputClass} min-w-64 flex-1`}
                    value={edits[group.id] ?? group.recipients.join(', ')}
                    onChange={(event) => {
                      setEdits({ ...edits, [group.id]: event.target.value });
                    }}
                  />
                  <button
                    type="button"
                    className={buttonClass}
                    onClick={() => {
                      act(
                        client.setGroupMembers(
                          organization,
                          domain,
                          group.id,
                          lines(edits[group.id] ?? group.recipients.join(', ')),
                        ),
                      );
                    }}
                  >
                    {t.saveMembers}
                  </button>
                  <ConfirmButton
                    t={t}
                    label={t.deleteGroup}
                    title={t.confirmGroupTitle}
                    target={group.address}
                    onConfirm={() => {
                      act(client.deleteGroup(organization, domain, group.id));
                    }}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </ResourceView>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!localPart.trim()) return;
          act(
            client.createGroup(organization, domain, localPart.trim().toLowerCase(), lines(members)),
            () => {
              setLocalPart('');
              setMembers('');
            },
          );
        }}
      >
        <input
          aria-label={t.groupName}
          className={inputClass}
          value={localPart}
          onChange={(event) => {
            setLocalPart(event.target.value);
          }}
        />
        <span className="self-center">@{domain}</span>
        <input
          aria-label={t.members}
          className={inputClass}
          value={members}
          onChange={(event) => {
            setMembers(event.target.value);
          }}
        />
        <button type="submit" className={buttonClass}>
          {t.createGroup}
        </button>
      </form>
    </section>
  );
}
