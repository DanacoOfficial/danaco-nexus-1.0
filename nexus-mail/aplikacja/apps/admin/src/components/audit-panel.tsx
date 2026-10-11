'use client';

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
import { buttonClass, inputClass, type PanelProps, type Texts } from './panel';
import { ResourceView, useResource } from './resource';

const at = (value: string) => value.replace('T', ' ').slice(0, 19);
const MAX_ENTRIES = 500;

function FilterBar({
  t,
  filters,
  onChange,
  withOutcome,
}: {
  t: Texts;
  filters: AuditFilters;
  onChange: (next: AuditFilters) => void;
  withOutcome: boolean;
}) {
  const field = (key: 'actor' | 'operation', label: string) => (
    <label className="flex flex-col gap-1">
      {label}
      <input
        className={`${inputClass} w-44`}
        value={filters[key]}
        onChange={(event) => {
          onChange({ ...filters, [key]: event.target.value });
        }}
      />
    </label>
  );
  const date = (key: 'from' | 'to', label: string) => (
    <label className="flex flex-col gap-1">
      {label}
      <input
        type="date"
        className={inputClass}
        value={filters[key]}
        onChange={(event) => {
          onChange({ ...filters, [key]: event.target.value });
        }}
      />
    </label>
  );
  return (
    <form
      aria-label={t.auditFilters}
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      {withOutcome ? (
        <label className="flex flex-col gap-1">
          {t.auditOutcome}
          <select
            className={inputClass}
            value={filters.outcome}
            onChange={(event) => {
              onChange({ ...filters, outcome: event.target.value as AuditFilters['outcome'] });
            }}
          >
            <option value="">{t.auditAll}</option>
            <option value="allowed">{t.allowed}</option>
            <option value="denied">{t.denied}</option>
            <option value="failed">{t.failed}</option>
          </select>
        </label>
      ) : null}
      {field('actor', t.auditActor)}
      {field('operation', t.auditOperation)}
      {date('from', t.auditFrom)}
      {date('to', t.auditTo)}
      <button
        type="button"
        className={buttonClass}
        onClick={() => {
          onChange(NO_FILTERS);
        }}
      >
        {t.clearFilters}
      </button>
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
      <FilterBar t={t} filters={filters} onChange={setFilters} withOutcome />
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
                <div className="overflow-x-auto">
                  <table className="w-full text-left [&_td]:py-1.5 [&_td]:pr-4 [&_th]:pr-4">
                    <thead>
                      <tr>
                        <th>{t.when}</th>
                        <th>{t.actor}</th>
                        <th>{t.operation}</th>
                        <th>{t.outcome}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((record) => (
                        <tr key={record.id}>
                          <td>{at(record.at)}</td>
                          <td>{record.actor}</td>
                          <td>
                            {record.operation}
                            {record.target ? ` (${record.target})` : ''}
                          </td>
                          <td>
                            {t[record.outcome]}
                            {record.reason ? ` — ${record.reason}` : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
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
              <FilterBar t={t} filters={filters} onChange={setFilters} withOutcome={false} />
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
                <div className="overflow-x-auto">
                  <table className="w-full text-left [&_td]:py-1.5 [&_td]:pr-4 [&_th]:pr-4">
                    <thead>
                      <tr>
                        <th>{t.when}</th>
                        <th>{t.actor}</th>
                        <th>{t.action}</th>
                        <th>{t.target}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((entry) => (
                        <tr key={entry.id}>
                          <td>{at(entry.at)}</td>
                          <td>{entry.actor}</td>
                          <td>{entry.action}</td>
                          <td>{entry.target}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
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
    </div>
  );
}
