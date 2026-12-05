// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/components/domain-wizard.tsx
// Responsibility:   Implements domain-wizard.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Locale, MessageKey } from '../i18n/messages';
import { withBasePath } from '../base-path';
import { Button, ConfirmAction, DnsRecordsView, Input, type ZoneRecord } from '@nexus-mail/design-system/web';
import { problemMessage } from '../lib/problems';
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

  const load = useCallback(async () => {
    try {
      const response = await fetch(withBasePath('/api/domains'), { headers: HEADERS });
      const body: unknown = response.ok ? await response.json() : [];
      setList(Array.isArray(body) ? (body as Domain[]) : []);
    } catch {
      setList([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function request(url: string, method = 'GET', body?: unknown): Promise<unknown> {
    setFailure(null);
    try {
      const response = await fetch(url, {
        method,
        headers: HEADERS,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      if (!response.ok) {
        setFailure(await problemMessage(response, t));
        return null;
      }
      return await response.json();
    } catch {
      // No network: say so, instead of leaving a button busy for ever.
      setFailure(t.genericError);
      return null;
    }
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
            <Button
              size="sm"
              onClick={() => {
                void showDns(domain.name);
              }}
            >
              {t.dnsRecords}
            </Button>
            {domain.verified ? null : (
              <Button
                size="sm"
                variant="primary"
                loading={busy === domain.name}
                onClick={() => {
                  void verify(domain.name);
                }}
              >
                {busy === domain.name ? t.verifying : t.verify}
              </Button>
            )}
            <ConfirmAction
              label={t.deleteDomain}
              accessibleName={`${t.deleteDomain} ${domain.name}`}
              title={t.confirmDomainTitle}
              description={t.confirmIrreversible}
              target={domain.name}
              confirmLabel={t.deleteDomain}
              cancelLabel={t.cancel}
              closeLabel={t.close}
              onConfirm={() => remove(domain.name)}
            />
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
        <Input
          className="min-w-48 flex-1"
          label={t.domainName}
          value={name}
          placeholder="firma.pl"
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <Button type="submit" variant="primary" disabled={!name.trim()}>
          {t.addDomain}
        </Button>
      </form>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
