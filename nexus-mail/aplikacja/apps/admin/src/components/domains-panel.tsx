'use client';

import { useState } from 'react';
import type { Domain } from '../client/admin-client';
import { DomainWizard } from './domain-wizard';
import { GroupsPanel } from './groups-panel';
import { buttonClass, inputClass, primaryButtonClass, type SavingPanelProps } from './panel';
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
                  <button
                    type="button"
                    className={buttonClass}
                    aria-label={`${t.dnsRecords} ${domain.name}`}
                    onClick={() => {
                      setOpen({ domain: domain.name, view: 'dns' });
                    }}
                  >
                    {t.dnsRecords}
                  </button>
                  {domain.verified ? (
                    <button
                      type="button"
                      className={buttonClass}
                      aria-label={`${t.groups} ${domain.name}`}
                      onClick={() => {
                        setOpen({ domain: domain.name, view: 'groups' });
                      }}
                    >
                      {t.groups}
                    </button>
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
        <label className="flex flex-col gap-1">
          {t.domainName}
          <input
            className={inputClass}
            value={name}
            placeholder="firma.pl"
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </label>
        <button type="submit" className={primaryButtonClass} disabled={!name.trim()}>
          {t.addDomain}
        </button>
      </form>
    </div>
  );
}
