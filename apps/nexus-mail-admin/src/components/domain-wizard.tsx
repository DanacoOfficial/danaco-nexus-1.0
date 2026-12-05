// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/domain-wizard.tsx
// Responsibility:   Implements domain-wizard.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, Card, DnsRecordsView } from '@nexus-mail/design-system/web';
import { useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { AdminError, type DomainDns, type DomainVerification } from '../client/admin-client';
import { ConfirmButton } from './confirm-button';
import type { SavingPanelProps } from './panel';
import { ResourceView, useResource } from './resource';

const CHECK_LABELS: Record<string, MessageKey> = {
  ok: 'checkOk',
  missing: 'checkMissing',
  mismatch: 'checkMismatch',
  error: 'checkError',
};

/**
 * DNS wizard of one domain: the records to publish grouped by purpose with copy buttons, the check of
 * what is published, the DKIM key rotation and the removal of a domain without mailboxes.
 */
export function DomainWizard({
  client,
  organization,
  domain,
  t,
  onError,
  onSaved,
  onChanged,
  onRemoved,
}: SavingPanelProps & { domain: string; onChanged: () => void; onRemoved: () => void }) {
  const { state, reload } = useResource(
    () => client.domainDns(organization, domain),
    [client, organization, domain],
    onError,
  );
  const [verification, setVerification] = useState<DomainVerification | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function verify() {
    setBusy(true);
    setNotice(null);
    try {
      const result = await client.verifyDomain(organization, domain);
      setVerification(result);
      if (result.ready) {
        onSaved();
        onChanged();
      }
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
    }
  }

  async function rotate() {
    setNotice(null);
    try {
      await client.rotateDkim(organization, domain);
      setNotice(t.domainRotated);
      reload();
    } catch (error) {
      onError(error);
    }
  }

  async function remove() {
    try {
      await client.removeDomain(organization, domain);
      onSaved();
      onRemoved();
    } catch (error) {
      if (error instanceof AdminError && error.conflict) setNotice(t.domainInUse);
      else onError(error);
    }
  }

  return (
    <Card aria-label={`${t.dnsRecords} ${domain}`}>
      <h2 className="text-lg font-semibold">
        {t.dnsIntro} {domain}
      </h2>
      <ResourceView state={state} t={t} onRetry={reload}>
        {(dns: DomainDns) => (
          <>
            <DnsRecordsView t={t} records={dns.records} />
            <details>
              <summary className="cursor-pointer text-accent">{t.zoneFile}</summary>
              <pre className="mt-2 overflow-x-auto rounded-lg bg-canvas p-3 text-sm">{dns.zoneFile}</pre>
            </details>
          </>
        )}
      </ResourceView>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" loading={busy} onClick={() => void verify()}>
          {busy ? t.domainChecking : t.domainCheck}
        </Button>
        <Button onClick={() => void rotate()}>{t.domainRotateDkim}</Button>
        <ConfirmButton
          t={t}
          label={t.domainDelete}
          title={t.confirmDomainTitle}
          target={domain}
          onConfirm={remove}
        />
      </div>
      {notice ? <p role="status">{notice}</p> : null}
      {verification ? (
        <div role="status" className="flex flex-col gap-2">
          <p className={verification.ready ? 'text-accent' : 'text-danger'}>
            {verification.ready ? t.domainReady : t.domainNotReady}
          </p>
          <ul className="flex flex-col gap-1">
            {verification.checks.map((check) => (
              <li key={`${check.type}-${check.name}-${check.purpose}`} className="flex flex-wrap gap-x-2">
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
    </Card>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
