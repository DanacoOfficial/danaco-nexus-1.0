'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Locale, MessageKey } from '../i18n/messages';
import { withBasePath } from '../base-path';
import type { ZoneRecord } from '@nexus-mail/design-system/web';
import { problemMessage } from '../lib/problems';
import { DnsRecordsView } from './dns-records-view';
import { RegistrarHints } from './registrar-hints';

interface Domain {
  name: string;
  verified: boolean;
}

interface Check {
  name: string;
  type: string;
  required: boolean;
  status: string;
}

interface Wizard {
  domain: string;
  records: ZoneRecord[];
  zoneFile: string;
}

interface Verification {
  ready: boolean;
  checks: Check[];
}

const HEADERS = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };

const CHECK_LABELS: Record<string, MessageKey> = {
  ok: 'checkOk',
  missing: 'checkMissing',
  mismatch: 'checkMismatch',
  error: 'checkError',
};

/**
 * Custom domains: add a domain, copy the records from the DNS wizard to the registrar, then verify.
 * Mailboxes can be created in the domain once it is verified.
 */
export function DomainWizard({
  t,
  locale,
  onVerified,
}: {
  t: Record<MessageKey, string>;
  locale: Locale;
  onVerified: () => void;
}) {
  const [list, setList] = useState<Domain[] | null>(null);
  const [name, setName] = useState('');
  const [wizard, setWizard] = useState<Wizard | null>(null);
  const [verification, setVerification] = useState<Verification | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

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
      setFailure(await problemMessage(response, t));
      return null;
    }
    return response.json();
  }

  async function showDns(domain: string) {
    setVerification(null);
    const result = (await request(withBasePath(`/api/domains/${encodeURIComponent(domain)}`))) as {
      records: ZoneRecord[];
      zoneFile: string;
    } | null;
    if (result) setWizard({ domain, records: result.records, zoneFile: result.zoneFile });
  }

  async function verify(domain: string) {
    setBusy(domain);
    const result = (await request(
      withBasePath(`/api/domains/${encodeURIComponent(domain)}/verify`),
      'POST',
    )) as Verification | null;
    setBusy(null);
    if (!result) return;
    setVerification({ ready: result.ready, checks: result.checks });
    if (result.ready) {
      await load();
      onVerified();
    }
  }

  async function remove(domain: string) {
    setRemoving(null);
    const done = await request(withBasePath(`/api/domains/${encodeURIComponent(domain)}`), 'DELETE');
    if (!done) return;
    if (wizard?.domain === domain) setWizard(null);
    await load();
    onVerified();
  }

  return (
    <section aria-labelledby="nm-domains" className="flex flex-col gap-4 rounded-2xl bg-surface p-6">
      <h2 id="nm-domains" className="text-lg font-semibold">
        {t.domains}
      </h2>
      {failure ? (
        <p role="alert" className="text-danger">
          {failure}
        </p>
      ) : null}
      {list === null ? <p className="text-muted">{t.loading}</p> : null}
      {list?.length === 0 ? <p className="text-muted">{t.domainsEmpty}</p> : null}
      <ul className="flex flex-col gap-2">
        {list?.map((domain) => (
          <li key={domain.name} className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <strong>{domain.name}</strong>
            <span className={domain.verified ? 'text-accent' : 'text-muted'}>
              {domain.verified ? t.verified : t.notVerified}
            </span>
            <button
              type="button"
              className="text-accent"
              onClick={() => {
                void showDns(domain.name);
              }}
            >
              {t.dnsRecords}
            </button>
            {domain.verified ? null : (
              <button
                type="button"
                className="text-accent disabled:opacity-50"
                disabled={busy === domain.name}
                onClick={() => {
                  void verify(domain.name);
                }}
              >
                {busy === domain.name ? t.verifying : t.verify}
              </button>
            )}
            {removing === domain.name ? (
              <span className="flex items-center gap-3">
                <button
                  type="button"
                  className="font-semibold text-danger"
                  onClick={() => {
                    void remove(domain.name);
                  }}
                >
                  {t.deleteDomain}
                </button>
                <button
                  type="button"
                  className="text-muted"
                  onClick={() => {
                    setRemoving(null);
                  }}
                >
                  {t.cancel}
                </button>
              </span>
            ) : (
              <button
                type="button"
                className="text-danger"
                onClick={() => {
                  setRemoving(domain.name);
                }}
              >
                {t.deleteDomain}
              </button>
            )}
          </li>
        ))}
      </ul>
      {wizard ? (
        <div className="flex flex-col gap-4">
          <h3 className="font-semibold">
            {t.dnsIntro} {wizard.domain}
          </h3>
          <RegistrarHints t={t} locale={locale} />
          <DnsRecordsView t={t} records={wizard.records} />
          <details>
            <summary className="cursor-pointer text-accent">{t.zoneFile}</summary>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-canvas p-3 text-sm">{wizard.zoneFile}</pre>
          </details>
        </div>
      ) : null}
      {verification ? (
        <div role="status" className="flex flex-col gap-2">
          <h3 className="font-semibold">{t.verifyResult}</h3>
          <p className={verification.ready ? 'text-accent' : 'text-danger'}>
            {verification.ready ? t.verifyReady : t.verifyNotReady}
          </p>
          <ul className="flex flex-col gap-1">
            {verification.checks.map((check) => (
              <li key={`${check.type}-${check.name}`} className="flex flex-wrap gap-x-2">
                <span aria-hidden>{check.status === 'ok' ? '✓' : '✗'}</span>
                <code className="break-all">
                  {check.type} {check.name}
                </code>
                <span className="text-muted">{t[CHECK_LABELS[check.status] ?? 'checkError']}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <form
        className="flex flex-wrap items-end gap-2"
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
        <label className="flex min-w-48 flex-1 flex-col gap-1">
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
        <button
          type="submit"
          disabled={!name.trim()}
          className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-50"
        >
          {t.addDomain}
        </button>
      </form>
    </section>
  );
}
