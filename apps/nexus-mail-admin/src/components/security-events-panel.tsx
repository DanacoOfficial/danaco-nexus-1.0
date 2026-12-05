// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/security-events-panel.tsx
// Responsibility:   Implements security-events-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, DataTable, Input, Select } from '@nexus-mail/design-system/web';
import { useMemo, useState } from 'react';
import type { SecurityEvent } from '../client/admin-client';
import { count, type MessageKey } from '../i18n/messages';
import {
  eventLabelKey,
  filterSecurityEvents,
  NO_SECURITY_FILTERS,
  periodStart,
  SECURITY_PERIODS,
  type SecurityFilters,
  type SecurityPeriod,
  securityEventRows,
} from '../lib/security-events';
import { CsvExportButton } from './csv-export-button';
import type { PanelProps } from './panel';
import { ResourceView, useResource } from './resource';

const MAX_EVENTS = 500;
const PERIOD_LABELS: Record<SecurityPeriod, MessageKey> = {
  1: 'securityPeriodDay',
  7: 'securityPeriodWeek',
  30: 'securityPeriodMonth',
};

const at = (value: string) => value.replace('T', ' ').slice(0, 19);

/** Sign-in failures and bans of the mail server; only platform roles may read them (ADR-0093). */
export function SecurityEvents({ client, t, onError }: Omit<PanelProps, 'organization'>) {
  const [period, setPeriod] = useState<SecurityPeriod>(1);
  const [filters, setFilters] = useState<SecurityFilters>(NO_SECURITY_FILTERS);
  const { state, reload } = useResource(
    () => client.securityEvents({ from: periodStart(period, new Date()) }, MAX_EVENTS),
    [client, period],
    onError,
    true,
  );
  const forbidden = state.status === 'failed' && state.forbidden;
  const label = useMemo(() => (event: string) => t[eventLabelKey(event)], [t]);
  return (
    <section aria-label={t.securityEvents} className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t.securityEvents}</h2>
      <p className="text-muted">{t.securityEventsNote}</p>
      {forbidden ? null : (
        <form
          aria-label={t.securityEventsFilters}
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <Select
            label={t.securityPeriod}
            value={String(period)}
            options={SECURITY_PERIODS.map((days) => ({ value: String(days), label: t[PERIOD_LABELS[days]] }))}
            onChange={(event) => {
              setPeriod(Number(event.target.value) as SecurityPeriod);
            }}
          />
          <Input
            className="w-44"
            label={t.securityAccountPart}
            value={filters.account}
            onChange={(event) => {
              setFilters({ ...filters, account: event.target.value });
            }}
          />
          <Input
            className="w-44"
            label={t.securityEventPart}
            value={filters.event}
            onChange={(event) => {
              setFilters({ ...filters, event: event.target.value });
            }}
          />
          <Button
            onClick={() => {
              setFilters(NO_SECURITY_FILTERS);
            }}
          >
            {t.clearFilters}
          </Button>
        </form>
      )}
      <ResourceView state={state} t={t} onRetry={reload} forbiddenText={t.platformOnly}>
        {(events: SecurityEvent[]) => {
          const shown = filterSecurityEvents(events, filters, label);
          return (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p role="status" className="text-muted">
                  {count(t, 'auditCount', events.length, { n: shown.length })}
                </p>
                <CsvExportButton
                  label={t.exportCsv}
                  filename="dziennik-bezpieczenstwa.csv"
                  header={[
                    t.when,
                    t.event,
                    t.securityEventType,
                    t.securityAccount,
                    t.securityAddress,
                    t.securityProtocol,
                    t.securityDetails,
                  ]}
                  rows={securityEventRows(shown, label)}
                />
              </div>
              {shown.length === 0 ? <p className="text-muted">{t.empty}</p> : null}
              {shown.length > 0 ? (
                <DataTable
                  label={t.securityEvents}
                  rows={shown}
                  rowKey={(entry, index) => `${entry.at}/${String(index)}`}
                  columns={[
                    { id: 'at', header: t.when, cell: (entry) => at(entry.at) },
                    { id: 'event', header: t.event, cell: (entry) => label(entry.event) },
                    {
                      id: 'account',
                      header: t.securityAccount,
                      breakAnywhere: true,
                      cell: (entry) => entry.account ?? '—',
                    },
                    {
                      id: 'address',
                      header: t.securityAddress,
                      breakAnywhere: true,
                      cell: (entry) => entry.remoteIp ?? '—',
                    },
                    { id: 'protocol', header: t.securityProtocol, cell: (entry) => entry.protocol ?? '—' },
                  ]}
                />
              ) : null}
            </>
          );
        }}
      </ResourceView>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
