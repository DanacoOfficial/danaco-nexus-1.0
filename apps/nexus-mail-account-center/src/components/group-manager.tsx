// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/components/group-manager.tsx
// Responsibility:   Implements group-manager.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, Input, Select, Textarea } from '@nexus-mail/design-system/web';
import { useCallback, useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { withBasePath } from '../base-path';
import { newExternalMembers, parseMembers } from '../lib/group-members';
import { problemMessage } from '../lib/problems';
import { ExternalMembersConfirmation } from './external-members-confirmation';
import { type Group, GroupRow } from './group-row';

const HEADERS = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };

/**
 * Groups of the signed-in person: create a group address and edit who receives its mail. Members outside
 * `domains` (the person's own domains) are added only after the person confirms them.
 */
export function GroupManager({ t, domains }: { t: Record<MessageKey, string>; domains: readonly string[] }) {
  const [list, setList] = useState<Group[] | null>(null);
  const [name, setName] = useState('');
  const [domain, setDomain] = useState(domains[0] ?? '');
  const [members, setMembers] = useState('');
  const [pending, setPending] = useState<string[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(withBasePath('/api/groups'), { headers: HEADERS });
      const body: unknown = response.ok ? await response.json() : [];
      setList(Array.isArray(body) ? (body as Group[]) : []);
    } catch {
      setList([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(url: string, method: string, body?: unknown) {
    setFailure(null);
    try {
      const response = await fetch(url, {
        method,
        headers: HEADERS,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      if (!response.ok) {
        setFailure(await problemMessage(response, t));
        return false;
      }
      await load();
      return true;
    } catch {
      setFailure(t.genericError);
      return false;
    }
  }

  async function create() {
    const created = await send(withBasePath('/api/groups'), 'POST', {
      localPart: name,
      domain,
      recipients: parseMembers(members),
    });
    setPending(null);
    if (created) {
      setName('');
      setMembers('');
    }
  }

  return (
    <section aria-labelledby="nm-groups" className="flex flex-col gap-4 rounded-2xl bg-surface p-6">
      <h2 id="nm-groups" className="text-lg font-semibold">
        {t.groups}
      </h2>
      {failure ? (
        <p role="alert" className="text-danger">
          {failure}
        </p>
      ) : null}
      {list === null ? <p className="text-muted">{t.loading}</p> : null}
      {list?.length === 0 ? <p className="text-muted">{t.groupsEmpty}</p> : null}
      <ul className="flex flex-col gap-3">
        {list?.map((group) => (
          <GroupRow
            key={group.id}
            t={t}
            group={group}
            ownDomains={domains}
            onSave={(id, recipients) =>
              send(withBasePath(`/api/groups/${encodeURIComponent(id)}`), 'PUT', { recipients })
            }
            onDelete={(id) => {
              void send(withBasePath(`/api/groups/${encodeURIComponent(id)}`), 'DELETE');
            }}
          />
        ))}
      </ul>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const outside = newExternalMembers(parseMembers(members), [], domains);
          if (outside.length > 0) setPending(outside);
          else void create();
        }}
      >
        <div className="flex flex-wrap items-end gap-2">
          <Input
            className="min-w-40 flex-1"
            label={t.groupName}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <span className="pb-2">@</span>
          <Select
            label={t.domain}
            value={domain}
            options={domains.map((entry) => ({ value: entry, label: entry }))}
            onChange={(event) => {
              setDomain(event.target.value);
            }}
          />
        </div>
        <Textarea
          label={t.members}
          rows={4}
          value={members}
          placeholder="anna@example.com"
          onChange={(event) => {
            setMembers(event.target.value);
            setPending(null);
          }}
        />
        {pending ? (
          <ExternalMembersConfirmation
            t={t}
            members={pending}
            onConfirm={() => {
              void create();
            }}
            onCancel={() => {
              setPending(null);
            }}
          />
        ) : (
          <Button type="submit" variant="primary" className="self-start" disabled={!name.trim()}>
            {t.createGroup}
          </Button>
        )}
      </form>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
