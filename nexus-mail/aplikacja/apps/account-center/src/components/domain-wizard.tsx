'use client';

import { useCallback, useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { withBasePath } from '../base-path';

interface Domain {
  name: string;
  verified: boolean;
}

interface Check {
  name: string;
  status: string;
  detail?: string | null;
}

const HEADERS = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };

async function problemTitle(response: Response): Promise<string> {
  const body = (await response.json().catch(() => ({}))) as { title?: unknown };
  return typeof body.title === 'string' ? body.title : `HTTP ${response.status}`;
}

/**
 * Custom domains: add a domain, copy the records from the DNS wizard to the registrar, then verify.
 * Mailboxes can be created in the domain once it is verified.
 */
export function DomainWizard({ t, onVerified }: { t: Record<MessageKey, string>; onVerified: () => void }) {
  const [list, setList] = useState<Domain[]>([]);
  const [name, setName] = useState('');
  const [zone, setZone] = useState<{ domain: string; zoneFile: string } | null>(null);
  const [checks, setChecks] = useState<Check[]>([]);
  const [failure, setFailure] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await fetch(withBasePath('/api/domains'), { headers: HEADERS });
    const body: unknown = response.ok ? await response.json() : [];
    setList(Array.isArray(body) ? (body as Domain[]) : []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function request(url: string, method = 'GET', body?: unknown): Promise<unknown> {
    setFailure(null);
    const response = await fetch(url, {
      method,
      headers: HEADERS,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok) {
      setFailure(await problemTitle(response));
      return null;
    }
    return response.json();
  }

  async function showDns(domain: string) {
    const result = (await request(withBasePath(`/api/domains/${encodeURIComponent(domain)}`))) as {
      zoneFile: string;
    } | null;
    if (result) setZone({ domain, zoneFile: result.zoneFile });
  }

  async function verify(domain: string) {
    const result = (await request(
      withBasePath(`/api/domains/${encodeURIComponent(domain)}/verify`),
      'POST',
    )) as {
      ready: boolean;
      checks: Check[];
    } | null;
    if (!result) return;
    setChecks(result.checks);
    if (result.ready) {
      await load();
      onVerified();
    }
  }

  return (
    <section aria-labelledby="nm-domains" className="flex flex-col gap-3 rounded-2xl bg-surface p-6">
      <h2 id="nm-domains" className="text-lg font-semibold">
        {t.domains}
      </h2>
      {failure ? (
        <p role="alert" className="text-danger">
          {failure}
        </p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {list.map((domain) => (
          <li key={domain.name} className="flex flex-wrap items-center gap-3">
            <strong>{domain.name}</strong>
            <span className="text-muted">{domain.verified ? t.verified : t.notVerified}</span>
            <button type="button" className="text-accent" onClick={() => void showDns(domain.name)}>
              {t.dnsRecords}
            </button>
            {domain.verified ? null : (
              <button type="button" className="text-accent" onClick={() => void verify(domain.name)}>
                {t.verify}
              </button>
            )}
            <button
              type="button"
              className="text-danger"
              onClick={() =>
                void request(withBasePath(`/api/domains/${encodeURIComponent(domain.name)}`), 'DELETE').then(
                  (done) => {
                    if (done) void load();
                  },
                )
              }
            >
              {t.deleteDomain}
            </button>
          </li>
        ))}
      </ul>
      {zone ? (
        <div className="flex flex-col gap-1">
          <span className="text-muted">
            {t.dnsIntro} {zone.domain}
          </span>
          <pre className="overflow-x-auto rounded-lg bg-canvas p-3 text-sm">{zone.zoneFile}</pre>
        </div>
      ) : null}
      {checks.length > 0 ? (
        <ul aria-label={t.verify} className="flex flex-col gap-1">
          {checks.map((check) => (
            <li key={check.name}>
              {check.status === 'ok' ? '✓' : '✗'} {check.name}
              {check.detail ? ` — ${check.detail}` : ''}
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void request(withBasePath('/api/domains'), 'POST', { name }).then(async (created) => {
            if (!created) return;
            setName('');
            await load();
            await showDns((created as Domain).name);
          });
        }}
      >
        <label className="flex flex-1 flex-col gap-1">
          <span>{t.domainName}</span>
          <input
            className="rounded-lg border border-line bg-canvas px-3 py-2"
            value={name}
            placeholder="firma.pl"
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </label>
        <button type="submit" className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent">
          {t.addDomain}
        </button>
      </form>
    </section>
  );
}
