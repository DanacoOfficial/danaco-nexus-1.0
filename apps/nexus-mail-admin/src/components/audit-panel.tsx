// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/audit-panel.tsx
// Responsibility:   Implements audit-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, DataTable, Input, Select } from '@nexus-mail/design-system/web';
import { type ReactNode, useState } from 'react';
import type { AuditRecord, ServiceAuditEntry } from '../client/admin-client';
import { count } from '../i18n/messages';
import {
  type AuditFilters,
  auditRows,
  filterAudit,
  filterServiceAudit,
  NO_FILTERS,
  serviceAuditRows,
} from '../lib/audit-filter';
import { CsvExportButton } from './csv-export-button';
import type { PanelProps, Texts } from './panel';
import { ResourceView, useResource } from './resource';
import { SecurityEvents } from './security-events-panel';

const at = (value: string) => value.replace('T', ' ').slice(0, 19);
const MAX_ENTRIES = 500;

function FilterBar({
  t,
  filters,
  onChange,
  withOutcome,
  label,
}: {
  t: Texts;
  filters: AuditFilters;
  onChange: (next: AuditFilters) => void;
  withOutcome: boolean;
  label: string;
}) {
  const field = (key: 'actor' | 'operation', label: string) => (
    <Input
      className="w-44"
      label={label}
      value={filters[key]}
      onChange={(event) => {
        onChange({ ...filters, [key]: event.target.value });
      }}
    />
  );
  const date = (key: 'from' | 'to', label: string) => (
    <Input
      type="date"
      label={label}
      value={filters[key]}
      onChange={(event) => {
        onChange({ ...filters, [key]: event.target.value });
      }}
    />
  );
  return (
    <form
      aria-label={label}
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      {withOutcome ? (
        <Select
          label={t.auditOutcome}
          value={filters.outcome}
          options={[
            { value: '', label: t.auditAll },
            { value: 'allowed', label: t.allowed },
            { value: 'denied', label: t.denied },
            { value: 'failed', label: t.failed },
          ]}
          onChange={(event) => {
            onChange({ ...filters, outcome: event.target.value as AuditFilters['outcome'] });
          }}
        />
      ) : null}
      {field('actor', t.auditActor)}
      {field('operation', t.auditOperation)}
      {date('from', t.auditFrom)}
      {date('to', t.auditTo)}
      <Button
        onClick={() => {
          onChange(NO_FILTERS);
        }}
      >
        {t.clearFilters}
      </Button>
    </form>
  );
}

function Summary({
  t,
  shown,
  total,
  children,
}: {
  t: Texts;
  shown: number;
  total: number;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p role="status" className="text-muted">
        {count(t, 'auditCount', total, { n: shown })}
      </p>
      {children}
    </div>
  );
}

/** The audit of the organization's portal operations, with refusals and their reasons. */
function OrganizationAudit({ client, organization, t, onError }: PanelProps) {
  const { state, reload } = useResource(
    () => client.audit(organization, MAX_ENTRIES),
    [client, organization],
    onError,
  );
  const [filters, setFilters] = useState<AuditFilters>(NO_FILTERS);
  return (
    <section aria-label={t.audit} className="flex flex-col gap-3">
      <FilterBar t={t} filters={filters} onChange={setFilters} withOutcome label={t.auditFilters} />
      <ResourceView state={state} t={t} onRetry={reload}>
        {(records: AuditRecord[]) => {
          const shown = filterAudit(records, filters);
          return (
            <>
              <Summary t={t} shown={shown.length} total={records.length}>
                <CsvExportButton
                  label={t.exportCsv}
                  filename="audyt.csv"
                  header={[t.when, t.actor, t.role, t.operation, t.target, t.outcome, t.auditReason]}
                  rows={auditRows(shown)}
                />
              </Summary>
              {shown.length === 0 ? <p className="text-muted">{t.empty}</p> : null}
              {shown.length > 0 ? (
                <DataTable
                  label={t.audit}
                  rows={shown}
                  rowKey={(record) => record.id}
                  columns={[
                    { id: 'at', header: t.when, cell: (record) => at(record.at) },
                    { id: 'actor', header: t.actor, cell: (record) => record.actor },
                    {
                      id: 'operation',
                      header: t.operation,
                      cell: (record) => `${record.operation}${record.target ? ` (${record.target})` : ''}`,
                    },
                    {
                      id: 'outcome',
                      header: t.outcome,
                      cell: (record) => `${t[record.outcome]}${record.reason ? ` — ${record.reason}` : ''}`,
                    },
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

/** Operations of services and periodic jobs of the control plane; only platform roles may read them. */
function ServiceAudit({ client, t, onError }: Omit<PanelProps, 'organization'>) {
  const { state, reload } = useResource(() => client.platformAudit(MAX_ENTRIES), [client], onError, true);
  const [filters, setFilters] = useState<AuditFilters>(NO_FILTERS);
  return (
    <section aria-label={t.auditServices} className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t.auditServices}</h2>
      <p className="text-muted">{t.auditServicesNote}</p>
      <ResourceView state={state} t={t} onRetry={reload} forbiddenText={t.platformOnly}>
        {(entries: ServiceAuditEntry[]) => {
          const shown = filterServiceAudit(entries, filters);
          return (
            <>
              <FilterBar
                t={t}
                filters={filters}
                onChange={setFilters}
                withOutcome={false}
                label={t.auditServicesFilters}
              />
              <Summary t={t} shown={shown.length} total={entries.length}>
                <CsvExportButton
                  label={t.exportCsv}
                  filename="audyt-uslug.csv"
                  header={[t.when, t.actor, t.action, t.target]}
                  rows={serviceAuditRows(shown)}
                />
              </Summary>
              {shown.length === 0 ? <p className="text-muted">{t.empty}</p> : null}
              {shown.length > 0 ? (
                <DataTable
                  label={t.auditServices}
                  rows={shown}
                  rowKey={(entry) => String(entry.id)}
                  columns={[
                    { id: 'at', header: t.when, cell: (entry) => at(entry.at) },
                    { id: 'actor', header: t.actor, cell: (entry) => entry.actor },
                    { id: 'action', header: t.action, cell: (entry) => entry.action },
                    { id: 'target', header: t.target, cell: (entry) => entry.target },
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

export function AuditPanel(props: PanelProps) {
  return (
    <div className="flex flex-col gap-8">
      <OrganizationAudit {...props} />
      <ServiceAudit client={props.client} t={props.t} onError={props.onError} />
      <SecurityEvents client={props.client} t={props.t} onError={props.onError} />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
