'use client';

import { useCallback, useEffect, useState } from 'react';
import { type Locale, messages } from '../i18n/messages';
import { AliasEditor } from './alias-editor';
import { DomainWizard } from './domain-wizard';
import { GroupManager } from './group-manager';
import { withBasePath } from '../base-path';

interface Mailbox {
  id: string;
  address: string;
  usedBytes: number;
  quotaBytes: number;
  aliases?: string[];
}

interface Overview {
  mailboxes: Mailbox[];
  domains: string[];
  webmailUrl: string;
  homeAccountUrl: string;
}

interface Availability {
  address: string;
  available: boolean;
  reason: string | null;
}

const HEADERS = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };
const CHECK_DELAY_MS = 300;

function gigabytes(bytes: number): string {
  return `${(bytes / 1024 ** 3).toFixed(bytes < 1024 ** 3 ? 2 : 1)} GB`;
}

async function problemTitle(response: Response): Promise<string> {
  const body = (await response.json().catch(() => ({}))) as { title?: unknown };
  return typeof body.title === 'string' ? body.title : `HTTP ${response.status}`;
}

/**
 * Account Center home (ADR-0022): the person's mailboxes and a form that checks the address while it
 * is typed and creates the mailbox; the first mailbox becomes the address used to sign in to mail.
 */
export function MailboxManager({ name, locale }: { name: string; locale: Locale }) {
  const t = messages(locale);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [localPart, setLocalPart] = useState('');
  const [domain, setDomain] = useState('');
  const [check, setCheck] = useState<Availability | null>(null);
  const [checking, setChecking] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await fetch(withBasePath('/api/mailboxes'), { headers: HEADERS });
    if (response.status === 401) {
      window.location.assign(withBasePath('/auth/login'));
      return;
    }
    if (!response.ok) {
      setFailure(await problemTitle(response));
      return;
    }
    const body = (await response.json()) as Overview;
    setOverview(body);
    setDomain((current) => current || (body.domains[0] ?? ''));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setCheck(null);
    if (!localPart.trim() || !domain) return undefined;
    setChecking(true);
    const timer = setTimeout(() => {
      const query = new URLSearchParams({ localPart: localPart.trim(), domain });
      void fetch(withBasePath(`/api/availability?${query.toString()}`), { headers: HEADERS })
        .then(async (response) => (response.ok ? ((await response.json()) as Availability) : null))
        .then((result) => {
          setCheck(result);
          setChecking(false);
        });
    }, CHECK_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [localPart, domain]);

  async function submit() {
    setFailure(null);
    const response = await fetch(withBasePath('/api/mailboxes'), {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify({ localPart: localPart.trim(), domain, displayName: name }),
    });
    if (!response.ok) {
      setFailure(await problemTitle(response));
      return;
    }
    const mailbox = (await response.json()) as Mailbox;
    setCreated(mailbox.address);
    setLocalPart('');
    await load();
  }

  const input = 'rounded-lg border border-line bg-canvas px-3 py-2';
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t.title}</h1>
        <span className="text-muted">{name}</span>
      </header>
      {failure ? (
        <p role="alert" className="text-danger">
          {t.error}: {failure}
        </p>
      ) : null}
      {created && overview ? (
        <p role="status" className="flex items-center justify-between gap-4 rounded-xl bg-subtle px-4 py-3">
          <span>
            {t.created} <strong>{created}</strong>
          </span>
          <a
            className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent"
            href={overview.webmailUrl}
          >
            {t.openMail}
          </a>
        </p>
      ) : null}
      <section aria-labelledby="nm-mailboxes" className="flex flex-col gap-2">
        <h2 id="nm-mailboxes" className="text-lg font-semibold">
          {t.mailboxes}
        </h2>
        {overview && overview.mailboxes.length === 0 ? <p className="text-muted">{t.none}</p> : null}
        <ul className="flex flex-col gap-2">
          {overview?.mailboxes.map((mailbox) => (
            <li key={mailbox.id} className="flex flex-col rounded-xl bg-surface px-4 py-3">
              <div className="flex justify-between">
                <span>{mailbox.address}</span>
                <span className="text-muted">
                  {gigabytes(mailbox.usedBytes)} / {gigabytes(mailbox.quotaBytes)} {t.used}
                </span>
              </div>
              <AliasEditor
                t={t}
                mailboxId={mailbox.id}
                aliases={mailbox.aliases ?? []}
                onChange={(next) => {
                  setOverview((current) =>
                    current
                      ? {
                          ...current,
                          mailboxes: current.mailboxes.map((entry) =>
                            entry.id === mailbox.id ? { ...entry, aliases: next } : entry,
                          ),
                        }
                      : current,
                  );
                }}
              />
            </li>
          ))}
        </ul>
      </section>
      <form
        className="flex flex-col gap-3 rounded-2xl bg-surface p-6"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <h2 className="text-lg font-semibold">{t.create}</h2>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-1 flex-col gap-1">
            <span>{t.name}</span>
            <input
              className={input}
              value={localPart}
              autoComplete="off"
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
              {overview?.domains.map((entry) => (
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
          className={check?.available === false ? 'text-danger' : 'text-muted'}
        >
          {checking
            ? t.checking
            : check
              ? check.available
                ? `${t.available}: ${check.address}`
                : check.reason
              : ''}
        </p>
        <button
          type="submit"
          disabled={!check?.available}
          className="self-start rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-50"
        >
          {t.create}
        </button>
      </form>
      {overview ? <GroupManager t={t} domains={overview.domains} /> : null}
      <DomainWizard t={t} onVerified={() => void load()} />
      {overview ? (
        <section aria-labelledby="nm-security" className="flex flex-col gap-2">
          <h2 id="nm-security" className="text-lg font-semibold">
            {t.security}
          </h2>
          <a href={overview.homeAccountUrl} className="self-start font-semibold text-accent underline">
            {t.accountSettings}
          </a>
        </section>
      ) : null}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void fetch(withBasePath('/auth/logout'), { method: 'POST', headers: HEADERS })
            .then((response) => response.json() as Promise<{ location: string }>)
            .then((body) => {
              window.location.assign(body.location);
            });
        }}
      >
        <button type="submit" className="text-accent">
          {t.signOut}
        </button>
      </form>
    </main>
  );
}
