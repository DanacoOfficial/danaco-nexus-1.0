// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/monitoring-panel.tsx
// Responsibility:   Implements monitoring-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Card, DataTable } from '@nexus-mail/design-system/web';
import type { ReactNode } from 'react';
import type { Domain, PlatformMonitoring, QueueEntry } from '../client/admin-client';
import { formatDuration, formatSize } from '@nexus-mail/i18n';
import { count, format, languageOf } from '../i18n/messages';
import { ConfirmButton } from './confirm-button';
import { type SavingPanelProps, type Texts } from './panel';
import { ReportsPanel } from './reports-panel';
import { ResourceView, useResource } from './resource';

const at = (value: string) => value.replace('T', ' ').slice(0, 19);

function Tile({ title, tone, children }: { title: string; tone?: 'bad'; children: ReactNode }) {
  return (
    <Card aria-label={title}>
      <h3 className="text-sm text-muted">{title}</h3>
      <div className={tone === 'bad' ? 'text-danger' : undefined}>{children}</div>
    </Card>
  );
}

function Health({ health, t }: { health: PlatformMonitoring; t: Texts }) {
  const state = (ok: boolean) => (ok ? t.statusOk : t.statusDown);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted">
        {t.monitoringChecked}: {at(health.checkedAt)}
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Tile title={t.monitoringDatabase} {...(health.database === 'ok' ? {} : { tone: 'bad' as const })}>
          <p>{state(health.database === 'ok')}</p>
        </Tile>
        <Tile title={t.monitoringMailServer} {...(health.mailServer.ok ? {} : { tone: 'bad' as const })}>
          <p>
            {state(health.mailServer.ok)}
            {health.mailServer.latencyMs === null
              ? ''
              : `, ${format(t, 'latency', { n: Math.round(health.mailServer.latencyMs) })}`}
          </p>
        </Tile>
        <Tile title={t.monitoringQueue}>
          {health.queue ? (
            <p>
              <strong className="text-2xl">{health.queue.total}</strong> {t.queueTotal},{' '}
              {health.queue.deferred} {t.queueDeferred}, {t.queueOldest}{' '}
              {health.queue.oldestAgeSeconds === null
                ? '—'
                : formatDuration(languageOf(t), health.queue.oldestAgeSeconds)}
            </p>
          ) : (
            <p>{t.unavailable}</p>
          )}
        </Tile>
        <Tile title={t.monitoringReports}>
          <p>
            {t.reportsLastCollected}:{' '}
            {health.reports.lastCollectedAt ? at(health.reports.lastCollectedAt) : t.reportsNever}
          </p>
          {health.reports.failedMailboxes ? (
            <p className="text-danger">
              {health.reports.failedMailboxes} {t.reportsFailedMailboxes}
            </p>
          ) : null}
        </Tile>
      </div>
      <Card aria-label={t.monitoringCertificates}>
        <h3 className="text-sm text-muted">{t.monitoringCertificates}</h3>
        <ul className="flex flex-col gap-1">
          {health.certificates.map((certificate) => (
            <li
              key={certificate.target}
              className={`flex flex-wrap gap-x-3 ${certificate.error || (certificate.daysLeft ?? 99) < 14 ? 'text-danger' : ''}`}
            >
              <span className="break-all">{certificate.target}</span>
              <span>
                {certificate.error || certificate.daysLeft === null
                  ? t.certError
                  : count(t, 'certDays', certificate.daysLeft)}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Queue({
  entries,
  props,
}: {
  entries: QueueEntry[];
  props: SavingPanelProps & { reload: () => void };
}) {
  const { client, t, onError, onSaved, reload } = props;
  if (entries.length === 0) return <p className="text-muted">{t.queueEmpty}</p>;
  return (
    <DataTable
      label={t.monitoringQueue}
      rows={entries}
      rowKey={(entry) => entry.id}
      columns={[
        { id: 'created', header: t.queueCreated, cell: (entry) => at(entry.createdAt) },
        {
          id: 'returnPath',
          header: t.queueReturnPath,
          breakAnywhere: true,
          cell: (entry) => entry.returnPath || '—',
        },
        {
          id: 'recipients',
          header: t.queueRecipients,
          breakAnywhere: true,
          cell: (entry) => entry.recipients.join(', '),
        },
        { id: 'size', header: t.queueSize, cell: (entry) => formatSize(languageOf(t), entry.size) },
        {
          id: 'nextRetry',
          header: t.queueNextRetry,
          cell: (entry) => (entry.nextRetry ? at(entry.nextRetry) : '—'),
        },
        {
          id: 'actions',
          header: t.columnActions,
          headerHidden: true,
          cell: (entry) => (
            <ConfirmButton
              t={t}
              label={t.queueCancel}
              title={t.confirmQueueTitle}
              description={t.confirmQueueDescription}
              confirmLabel={t.confirmQueueAction}
              target={`${entry.returnPath || entry.id} → ${entry.recipients.join(', ')}`}
              onConfirm={() => {
                client.cancelQueued(entry.id).then(() => {
                  onSaved();
                  reload();
                }, onError);
              }}
            />
          ),
        },
      ]}
    />
  );
}

/**
 * Monitoring: the health of the platform and its outgoing queue (platform roles) and the DMARC and
 * TLS-RPT reports of the organization's domains.
 */
export function MonitoringPanel(props: SavingPanelProps) {
  const { client, organization, t, onError } = props;
  const health = useResource(() => client.platformMonitoring(), [client], onError, true);
  const queue = useResource(() => client.queue(100), [client], onError, true);
  const domains = useResource(() => client.domains(organization), [client, organization], onError);
  return (
    <div className="flex flex-col gap-8">
      <section aria-label={t.monitoringHealth} className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t.monitoringHealth}</h2>
        <ResourceView state={health.state} t={t} onRetry={health.reload} forbiddenText={t.platformOnly}>
          {(value: PlatformMonitoring) => <Health health={value} t={t} />}
        </ResourceView>
      </section>
      <section aria-label={t.queueTitle} className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t.queueTitle}</h2>
        <ResourceView state={queue.state} t={t} onRetry={queue.reload} forbiddenText={t.platformOnly}>
          {(entries: QueueEntry[]) => <Queue entries={entries} props={{ ...props, reload: queue.reload }} />}
        </ResourceView>
      </section>
      <ResourceView state={domains.state} t={t} onRetry={domains.reload}>
        {(list: Domain[]) => (
          <ReportsPanel
            {...props}
            domains={list.filter((domain) => domain.verified).map((domain) => domain.name)}
          />
        )}
      </ResourceView>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
