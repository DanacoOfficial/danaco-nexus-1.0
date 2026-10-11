'use client';

import { useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { withBasePath } from '../base-path';
import { problemMessage, reasonText } from '../lib/problems';

interface Availability {
  address: string;
  available: boolean;
  reasonCode: string | null;
}

export interface CreatedMailbox {
  id: string;
  address: string;
}

const HEADERS = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };
const CHECK_DELAY_MS = 300;

/**
 * The address form: the address is checked while it is typed and the mailbox is created in the chosen
 * domain. `heading` is `h2` text; `onCreated` receives the new mailbox.
 */
export function MailboxCreateForm({
  t,
  domains,
  displayName,
  heading,
  onCreated,
}: {
  t: Record<MessageKey, string>;
  domains: readonly string[];
  displayName: string;
  heading: string;
  onCreated: (mailbox: CreatedMailbox) => void;
}) {
  const [localPart, setLocalPart] = useState('');
  const [domain, setDomain] = useState(domains[0] ?? '');
  const [check, setCheck] = useState<Availability | null>(null);
  const [checkFailed, setCheckFailed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [creating, setCreating] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    setCheck(null);
    setCheckFailed(false);
    if (!localPart.trim() || !domain) return undefined;
    setChecking(true);
    const timer = setTimeout(() => {
      const query = new URLSearchParams({ localPart: localPart.trim(), domain });
      void fetch(withBasePath(`/api/availability?${query.toString()}`), { headers: HEADERS })
        .then(async (response) => (response.ok ? ((await response.json()) as Availability) : null))
        .catch(() => null)
        .then((result) => {
          setCheck(result);
          setCheckFailed(result === null);
          setChecking(false);
        });
    }, CHECK_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [localPart, domain]);

  async function submit() {
    setFailure(null);
    setCreating(true);
    try {
      const response = await fetch(withBasePath('/api/mailboxes'), {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({ localPart: localPart.trim(), domain, displayName }),
      });
      if (!response.ok) {
        setFailure(await problemMessage(response, t));
        return;
      }
      setLocalPart('');
      onCreated((await response.json()) as CreatedMailbox);
    } catch {
      setFailure(t.genericError);
    } finally {
      setCreating(false);
    }
  }

  const input = 'rounded-lg border border-line bg-canvas px-3 py-2';
  const status = checking
    ? t.checking
    : checkFailed
      ? t.genericError
      : check
        ? check.available
          ? `${t.available}: ${check.address}`
          : reasonText(t, check.reasonCode)
        : '';
  return (
    <form
      className="flex flex-col gap-3 rounded-2xl bg-surface p-6"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h2 className="text-lg font-semibold">{heading}</h2>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-40 flex-1 flex-col gap-1">
          <span>{t.name}</span>
          <input
            className={input}
            value={localPart}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby="nm-availability"
            onChange={(event) => {
              setLocalPart(event.target.value);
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
      <p
        id="nm-availability"
        role="status"
        className={check?.available === false || checkFailed ? 'text-danger' : 'text-muted'}
      >
        {status}
      </p>
      {failure ? (
        <p role="alert" className="text-danger">
          {failure}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={!check?.available || creating}
        className="self-start rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-50"
      >
        {creating ? t.creating : t.create}
      </button>
    </form>
  );
}
