'use client';

import { useState } from 'react';
import type { DmarcSummary, TlsSummary } from '../client/admin-client';
import { fill } from '../i18n/messages';
import { BarList, DataTable, StackedDayBars } from './charts';
import { cardClass, inputClass, type PanelProps } from './panel';
import { ResourceView, useResource } from './resource';

const RANGES = [7, 30, 90] as const;
const DAY_MS = 86_400_000;

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col">
      <span className="text-sm text-muted">{label}</span>
      <strong className="text-2xl tabular-nums">{value}</strong>
    </div>
  );
}

function Dmarc({ summary, t }: { summary: DmarcSummary; t: PanelProps['t'] }) {
  const days = summary.byDay.map((day) => ({
    label: day.date,
    good: day.dmarcPass,
    bad: day.messages - day.dmarcPass,
  }));
  return (
    <section aria-label={t.dmarcTitle} className={cardClass}>
      <h3 className="font-semibold">{t.dmarcTitle}</h3>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <Figure label={t.dmarcMessages} value={summary.messages} />
        <Figure label={t.dmarcPass} value={summary.dmarcPass} />
        <Figure label={t.dmarcFail} value={summary.dmarcFail} />
        <Figure label={t.dmarcQuarantined} value={summary.quarantined} />
        <Figure label={t.dmarcRejected} value={summary.rejected} />
      </div>
      <h4 className="text-sm text-muted">{t.dmarcByDay}</h4>
      <StackedDayBars
        points={days}
        goodLabel={t.dmarcPass}
        badLabel={t.dmarcFail}
        description={`${t.dmarcByDay}: ${String(summary.messages)} ${t.dmarcMessages}, ${String(summary.dmarcPass)} ${t.dmarcPass}`}
      />
      <DataTable
        summary={`${t.chartData}: ${t.dmarcByDay}`}
        head={[t.when, t.dmarcPass, t.dmarcFail]}
        rows={days.map((day) => [day.label, day.good, day.bad])}
      />
      <h4 className="text-sm text-muted">{t.dmarcBySource}</h4>
      <BarList
        rows={summary.bySource.map((source) => ({
          label: source.sourceIp,
          good: source.dmarcPass,
          bad: source.dmarcFail,
        }))}
        goodLabel={t.dmarcPass}
        badLabel={t.dmarcFail}
      />
    </section>
  );
}

function Tls({ summary, t }: { summary: TlsSummary; t: PanelProps['t'] }) {
  return (
    <section aria-label={t.tlsTitle} className={cardClass}>
      <h3 className="font-semibold">{t.tlsTitle}</h3>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <Figure label={t.tlsSuccess} value={summary.successfulSessions} />
        <Figure label={t.tlsFailed} value={summary.failedSessions} />
      </div>
      {summary.failures.length > 0 ? (
        <>
          <h4 className="text-sm text-muted">{t.tlsFailures}</h4>
          <BarList
            rows={summary.failures.map((failure) => ({
              label: failure.resultType,
              good: 0,
              bad: failure.sessions,
            }))}
            badLabel={t.tlsFailed}
          />
        </>
      ) : null}
    </section>
  );
}

/** DMARC and TLS-RPT reports of one domain over the last 7, 30 or 90 days, drawn from the admin API's summaries. */
export function ReportsPanel({
  client,
  organization,
  domains,
  t,
  onError,
}: PanelProps & { domains: string[] }) {
  const [chosen, setChosen] = useState('');
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const domain = chosen || domains[0] || '';
  const range = () => ({ from: new Date(Date.now() - days * DAY_MS).toISOString() });
  const dmarc = useResource(
    () => client.dmarcReport(organization, domain, range()),
    [client, organization, domain, days],
    onError,
    true,
  );
  const tls = useResource(
    () => client.tlsReport(organization, domain, range()),
    [client, organization, domain, days],
    onError,
    true,
  );
  if (domains.length === 0) return <p className="text-muted">{t.domainsEmpty}</p>;
  return (
    <section aria-label={t.reportsTitle} className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{t.reportsTitle}</h2>
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1">
          {t.reportsDomain}
          <select
            className={inputClass}
            value={domain}
            onChange={(event) => {
              setChosen(event.target.value);
            }}
          >
            {domains.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          {t.reportsRange}
          <select
            className={inputClass}
            value={days}
            onChange={(event) => {
              setDays(Number(event.target.value) as (typeof RANGES)[number]);
            }}
          >
            {RANGES.map((value) => (
              <option key={value} value={value}>
                {fill(t.reportsDays, { n: value })}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ResourceView state={dmarc.state} t={t} onRetry={dmarc.reload} forbiddenText={t.forbidden}>
        {(summary: DmarcSummary) =>
          summary.reports === 0 ? (
            <p className="text-muted">{t.reportsEmpty}</p>
          ) : (
            <Dmarc summary={summary} t={t} />
          )
        }
      </ResourceView>
      <ResourceView state={tls.state} t={t} onRetry={tls.reload} forbiddenText={t.forbidden}>
        {(summary: TlsSummary) => (summary.reports === 0 ? null : <Tls summary={summary} t={t} />)}
      </ResourceView>
    </section>
  );
}
