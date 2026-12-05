// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/admin-app.tsx
// Responsibility:   Implements admin-app.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { AppHeader, Button, Input, Select, SkipLink, Tabs } from '@nexus-mail/design-system/web';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  type AdminApi,
  AdminClient,
  AdminError,
  type Organization,
  type RoleAssignment,
} from '../client/admin-client';
import { type Locale, type MessageKey, messages, themeLabels } from '../i18n/messages';
import { useWideLayout } from '../lib/use-wide-layout';
import { AdminsPanel } from './admins-panel';
import { AuditPanel } from './audit-panel';
import { DomainsPanel } from './domains-panel';
import { MonitoringPanel } from './monitoring-panel';
import type { SavingPanelProps } from './panel';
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
  /** The brand mark of Nexus Mail; absent when its files were not generated. */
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
  const wide = useWideLayout();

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
          <Button variant="primary" className="self-start" onClick={start}>
            {t.retry}
          </Button>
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
      <SkipLink href="#nm-content">{t.skipToContent}</SkipLink>
      <AppHeader title={t.title} user={email} logo={logo} themeLabels={themeLabels(t)} />
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        {known.length > 0 ? (
          <Select
            className="min-w-64"
            label={t.organization}
            placeholder=""
            value={organization ?? ''}
            options={known.map((entry) => ({ value: entry.id, label: entry.name }))}
            onChange={(event) => {
              setOrganization(event.target.value || null);
              setNotice(null);
            }}
          />
        ) : (
          <Input
            className="w-96 max-w-full"
            label={t.organization}
            value={organization ?? ''}
            onChange={(event) => {
              setOrganization(event.target.value.trim() || null);
            }}
          />
        )}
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
            <Input
              className="w-72 max-w-full"
              label={t.organizationName}
              value={newOrganization}
              onChange={(event) => {
                setNewOrganization(event.target.value);
              }}
            />
            <Button type="submit" variant="primary" disabled={!newOrganization.trim()}>
              {t.createOrganization}
            </Button>
          </form>
        ) : null}
      </div>
      <div id="nm-content" className="flex min-w-0 flex-col gap-4">
        {notice ? (
          <p
            role={notice.tone === 'error' ? 'alert' : 'status'}
            className={notice.tone === 'error' ? 'text-danger' : ''}
          >
            {notice.text}
          </p>
        ) : null}
        <Tabs
          label={t.sections}
          orientation={wide ? 'vertical' : 'horizontal'}
          value={tab}
          tabs={TABS.map((entry) => ({
            id: entry.id,
            label: t[entry.label],
            panel: entry.id === tab ? content(organization) : null,
          }))}
          onChange={(id) => {
            setTab(id as Tab);
            setNotice(null);
          }}
        />
      </div>
    </main>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
