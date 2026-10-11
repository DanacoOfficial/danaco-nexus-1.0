'use client';

import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  type AdminApi,
  AdminClient,
  AdminError,
  type Organization,
  type RoleAssignment,
} from '../client/admin-client';
import { type Locale, type MessageKey, messages } from '../i18n/messages';
import { AdminsPanel } from './admins-panel';
import { AppHeader } from './app-header';
import { AuditPanel } from './audit-panel';
import { DomainsPanel } from './domains-panel';
import { MonitoringPanel } from './monitoring-panel';
import { inputClass, primaryButtonClass, type SavingPanelProps } from './panel';
import { PlatformPanel } from './platform-panel';
import { PolicyPanel } from './policy-panel';
import { QuarantinePanel } from './quarantine-panel';
import { SharedMailboxesPanel } from './shared-mailboxes-panel';
import { TracePanel } from './trace-panel';
import { UsersPanel } from './users-panel';
import { OverviewPanel } from './overview-panel';

type Tab =
  | 'overview'
  | 'domains'
  | 'users'
  | 'shared'
  | 'admins'
  | 'audit'
  | 'trace'
  | 'quarantine'
  | 'policy'
  | 'monitoring'
  | 'platform';

const TABS: readonly { id: Tab; label: MessageKey }[] = [
  { id: 'overview', label: 'overview' },
  { id: 'domains', label: 'domains' },
  { id: 'users', label: 'users' },
  { id: 'shared', label: 'shared' },
  { id: 'admins', label: 'admins' },
  { id: 'audit', label: 'audit' },
  { id: 'trace', label: 'trace' },
  { id: 'quarantine', label: 'quarantine' },
  { id: 'policy', label: 'policy' },
  { id: 'monitoring', label: 'monitoring' },
  { id: 'platform', label: 'platformRoles' },
];

type Notice = { text: string; tone: 'saved' | 'error' };

export interface AdminAppProps {
  email: string;
  locale: Locale;
  /** The account settings of Nexus Home, where sign-in rules live. */
  homeAccountUrl: string;
  client?: AdminApi;
  /** The brand mark; empty until the mark is approved. */
  logo?: ReactNode;
}

/**
 * The administration portal. It shows every section to every role on purpose: what a role may do is
 * decided by `admin-api` (ADR-0025) and a refused operation is explained, never hidden as if it did not exist.
 */
export function AdminApp({ email, locale, homeAccountUrl, client: given, logo }: AdminAppProps) {
  const t = messages(locale);
  const client = useMemo(() => given ?? new AdminClient(), [given]);
  const [roles, setRoles] = useState<RoleAssignment[] | null>(null);
  const [failedStart, setFailedStart] = useState(false);
  const [organization, setOrganization] = useState<string | null>(null);
  const [known, setKnown] = useState<Organization[]>([]);
  const [newOrganization, setNewOrganization] = useState('');
  const [tab, setTab] = useState<Tab>('overview');
  const [notice, setNotice] = useState<Notice | null>(null);

  const start = useCallback(() => {
    setFailedStart(false);
    setRoles(null);
    client.me().then(
      (assigned) => {
        setRoles(assigned);
        setOrganization(assigned.find((entry) => entry.organizationId)?.organizationId ?? null);
        if (assigned.length > 0) client.organizations().then(setKnown, () => undefined);
      },
      () => {
        setFailedStart(true);
        setRoles([]);
      },
    );
  }, [client]);

  useEffect(start, [start]);

  const report = useCallback(
    (error: unknown) => {
      const text =
        error instanceof AdminError && error.forbidden
          ? t.forbidden
          : error instanceof AdminError && error.conflict
            ? t.conflict
            : t.error;
      setNotice({ text, tone: 'error' });
    },
    [t],
  );
  const saved = useCallback(() => {
    setNotice({ text: t.saved, tone: 'saved' });
  }, [t]);

  if (roles === null)
    return (
      <p role="status" className="p-8">
        {t.loading}
      </p>
    );
  if (roles.length === 0)
    return (
      <main className="mx-auto flex max-w-2xl flex-col gap-4 p-8">
        <p role="alert">{failedStart ? t.error : t.noAccess}</p>
        {failedStart ? (
          <button type="button" className={`${primaryButtonClass} self-start`} onClick={start}>
            {t.retry}
          </button>
        ) : null}
      </main>
    );

  const platformOwner = roles.some((entry) => entry.organizationId === null && entry.role === 'owner');
  const panelProps = (id: string): SavingPanelProps => ({
    client,
    organization: id,
    t,
    onError: report,
    onSaved: saved,
  });
  const content = (id: string | null): ReactNode => {
    if (tab === 'platform') return <PlatformPanel {...panelProps(id ?? '')} />;
    if (!id) return <p className="text-muted">{t.chooseOrganization}</p>;
    const props = panelProps(id);
    switch (tab) {
      case 'overview':
        return <OverviewPanel {...props} />;
      case 'domains':
        return <DomainsPanel {...props} />;
      case 'users':
        return <UsersPanel {...props} />;
      case 'shared':
        return <SharedMailboxesPanel {...props} />;
      case 'admins':
        return <AdminsPanel {...props} />;
      case 'audit':
        return <AuditPanel {...props} />;
      case 'trace':
        return <TracePanel {...props} />;
      case 'quarantine':
        return <QuarantinePanel {...props} />;
      case 'policy':
        return <PolicyPanel {...props} homeAccountUrl={homeAccountUrl} />;
      case 'monitoring':
        return <MonitoringPanel {...props} />;
    }
  };
  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-4 p-4 sm:p-6">
      <a
        href="#nm-content"
        className="sr-only focus:not-sr-only focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
      >
        {t.skipToContent}
      </a>
      <AppHeader t={t} email={email} logo={logo} />
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <label className="flex flex-col gap-1">
          {t.organization}
          {known.length > 0 ? (
            <select
              className={`${inputClass} min-w-64`}
              value={organization ?? ''}
              onChange={(event) => {
                setOrganization(event.target.value || null);
                setNotice(null);
              }}
            >
              <option value="" />
              {known.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              className={`${inputClass} w-96 max-w-full`}
              value={organization ?? ''}
              onChange={(event) => {
                setOrganization(event.target.value.trim() || null);
              }}
            />
          )}
        </label>
        {platformOwner ? (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              client.createOrganization(newOrganization.trim()).then((created) => {
                setKnown((current) => [...current, created]);
                setOrganization(created.id);
                setNewOrganization('');
                saved();
              }, report);
            }}
          >
            <input
              aria-label={t.organizationName}
              placeholder={t.organizationName}
              className={`${inputClass} w-72 max-w-full`}
              value={newOrganization}
              onChange={(event) => {
                setNewOrganization(event.target.value);
              }}
            />
            <button type="submit" className={primaryButtonClass} disabled={!newOrganization.trim()}>
              {t.createOrganization}
            </button>
          </form>
        ) : null}
      </div>
      <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label={t.sections}>
          <div
            role="tablist"
            aria-orientation="vertical"
            className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible"
          >
            {TABS.map((entry) => (
              <button
                key={entry.id}
                role="tab"
                type="button"
                aria-selected={tab === entry.id}
                className="whitespace-nowrap rounded-lg px-3 py-2 text-left hover:bg-hover aria-selected:bg-selected aria-selected:font-semibold"
                onClick={() => {
                  setTab(entry.id);
                  setNotice(null);
                }}
              >
                {t[entry.label]}
              </button>
            ))}
          </div>
        </nav>
        <div id="nm-content" className="flex min-w-0 flex-col gap-4">
          {notice ? (
            <p
              role={notice.tone === 'error' ? 'alert' : 'status'}
              className={notice.tone === 'error' ? 'text-danger' : ''}
            >
              {notice.text}
            </p>
          ) : null}
          <section role="tabpanel" className="flex min-w-0 flex-col gap-4">
            {content(organization)}
          </section>
        </div>
      </div>
    </main>
  );
}
