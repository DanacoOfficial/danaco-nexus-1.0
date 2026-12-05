// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/groups-panel.tsx
// Responsibility:   Implements groups-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, Card, Input } from '@nexus-mail/design-system/web';
import { useState } from 'react';
import type { Group } from '../client/admin-client';
import { ConfirmButton } from './confirm-button';
import type { PanelProps } from './panel';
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
    <Card aria-label={`${t.groups} ${domain}`}>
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
                  <Input
                    className="min-w-64 flex-1"
                    label={`${t.members} ${group.address}`}
                    labelHidden
                    value={edits[group.id] ?? group.recipients.join(', ')}
                    onChange={(event) => {
                      setEdits({ ...edits, [group.id]: event.target.value });
                    }}
                  />
                  <Button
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
                  </Button>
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
        <Input
          label={t.groupName}
          value={localPart}
          onChange={(event) => {
            setLocalPart(event.target.value);
          }}
        />
        <span className="self-center">@{domain}</span>
        <Input
          label={t.members}
          value={members}
          onChange={(event) => {
            setMembers(event.target.value);
          }}
        />
        <Button type="submit">{t.createGroup}</Button>
      </form>
    </Card>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
