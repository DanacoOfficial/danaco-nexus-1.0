// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/domains-panel.tsx
// Responsibility:   Implements domains-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, Input } from '@nexus-mail/design-system/web';
import { useState } from 'react';
import type { Domain } from '../client/admin-client';
import { DomainWizard } from './domain-wizard';
import { GroupsPanel } from './groups-panel';
import type { SavingPanelProps } from './panel';
import { ResourceView, useResource } from './resource';

type Open = { domain: string; view: 'dns' | 'groups' } | null;

/** Domains of the organization: each opens its DNS wizard, a verified one also its groups. */
export function DomainsPanel(props: SavingPanelProps) {
  const { client, organization, t, onError } = props;
  const { state, reload } = useResource(() => client.domains(organization), [client, organization], onError);
  const [name, setName] = useState('');
  const [open, setOpen] = useState<Open>(null);
  return (
    <div className="flex flex-col gap-4">
      <ResourceView state={state} t={t} onRetry={reload}>
        {(domains: Domain[]) =>
          domains.length === 0 ? (
            <p className="text-muted">{t.domainsEmpty}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {domains.map((domain) => (
                <li key={domain.name} className="flex flex-wrap items-center gap-3">
                  <strong>{domain.name}</strong>
                  <span className={domain.verified ? 'text-accent' : 'text-muted'}>
                    {domain.verified ? t.verified : t.unverified}
                  </span>
                  <Button
                    size="sm"
                    aria-label={`${t.dnsRecords} ${domain.name}`}
                    onClick={() => {
                      setOpen({ domain: domain.name, view: 'dns' });
                    }}
                  >
                    {t.dnsRecords}
                  </Button>
                  {domain.verified ? (
                    <Button
                      size="sm"
                      aria-label={`${t.groups} ${domain.name}`}
                      onClick={() => {
                        setOpen({ domain: domain.name, view: 'groups' });
                      }}
                    >
                      {t.groups}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )
        }
      </ResourceView>
      {open?.view === 'dns' ? (
        <DomainWizard
          {...props}
          domain={open.domain}
          onChanged={reload}
          onRemoved={() => {
            setOpen(null);
            reload();
          }}
        />
      ) : null}
      {open?.view === 'groups' ? <GroupsPanel {...props} domain={open.domain} /> : null}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const added = name.trim().toLowerCase();
          client.addDomain(organization, added).then(() => {
            setName('');
            setOpen({ domain: added, view: 'dns' });
            reload();
          }, onError);
        }}
      >
        <Input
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
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
