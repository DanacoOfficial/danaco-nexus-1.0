'use client';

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
    const response = await fetch(withBasePath('/api/groups'), { headers: HEADERS });
    const body: unknown = response.ok ? await response.json() : [];
    setList(Array.isArray(body) ? (body as Group[]) : []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(url: string, method: string, body?: unknown) {
    setFailure(null);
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

  const input = 'rounded-lg border border-line bg-canvas px-3 py-2';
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
          <label className="flex min-w-40 flex-1 flex-col gap-1">
            <span>{t.groupName}</span>
            <input
              className={input}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
            />
          </label>
          <span className="pb-2">@</span>
          <label className="flex flex-col gap-1">
            <span>{t.domain}</span>
            <select
              className={input}
              value={domain}
              onChange={(event) => {
                setDomain(event.target.value);
              }}
            >
              {domains.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1">
          <span>{t.members}</span>
          <textarea
            className={`${input} min-h-24`}
            value={members}
            placeholder="anna@example.com"
            onChange={(event) => {
              setMembers(event.target.value);
              setPending(null);
            }}
          />
        </label>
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
          <button
            type="submit"
            disabled={!name.trim()}
            className="self-start rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-50"
          >
            {t.createGroup}
          </button>
        )}
      </form>
    </section>
  );
}
