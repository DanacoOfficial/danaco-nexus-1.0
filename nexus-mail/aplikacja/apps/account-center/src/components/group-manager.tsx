'use client';

import { useCallback, useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { withBasePath } from '../base-path';

interface Group {
  id: string;
  address: string;
  recipients: string[];
}

const HEADERS = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };

/** Addresses typed one per line or separated by commas. */
export function parseMembers(value: string): string[] {
  return value
    .split(/[\n,;]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

async function problemTitle(response: Response): Promise<string> {
  const body = (await response.json().catch(() => ({}))) as { title?: unknown };
  return typeof body.title === 'string' ? body.title : `HTTP ${response.status}`;
}

/** Groups of the signed-in person: create a group address and edit who receives its mail. */
export function GroupManager({ t, domains }: { t: Record<MessageKey, string>; domains: readonly string[] }) {
  const [list, setList] = useState<Group[]>([]);
  const [name, setName] = useState('');
  const [domain, setDomain] = useState(domains[0] ?? '');
  const [members, setMembers] = useState('');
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
      setFailure(await problemTitle(response));
      return false;
    }
    await load();
    return true;
  }

  const input = 'rounded-lg border border-line bg-canvas px-3 py-2';
  return (
    <section aria-labelledby="nm-groups" className="flex flex-col gap-3 rounded-2xl bg-surface p-6">
      <h2 id="nm-groups" className="text-lg font-semibold">
        {t.groups}
      </h2>
      {failure ? (
        <p role="alert" className="text-danger">
          {failure}
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {list.map((group) => (
          <li key={group.id} className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <strong>{group.address}</strong>
              <button
                type="button"
                className="text-danger"
                onClick={() =>
                  void send(withBasePath(`/api/groups/${encodeURIComponent(group.id)}`), 'DELETE')
                }
              >
                {t.deleteGroup}
              </button>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-muted">{t.members}</span>
              <textarea
                className={input}
                defaultValue={group.recipients.join('\n')}
                onBlur={(event) =>
                  void send(withBasePath(`/api/groups/${encodeURIComponent(group.id)}`), 'PUT', {
                    recipients: parseMembers(event.target.value),
                  })
                }
              />
            </label>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send(withBasePath('/api/groups'), 'POST', {
            localPart: name,
            domain,
            recipients: parseMembers(members),
          }).then((created) => {
            if (created) {
              setName('');
              setMembers('');
            }
          });
        }}
      >
        <div className="flex items-end gap-2">
          <label className="flex flex-1 flex-col gap-1">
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
            className={input}
            value={members}
            placeholder="anna@example.com"
            onChange={(event) => {
              setMembers(event.target.value);
            }}
          />
        </label>
        <button
          type="submit"
          className="self-start rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent"
        >
          {t.createGroup}
        </button>
      </form>
    </section>
  );
}
