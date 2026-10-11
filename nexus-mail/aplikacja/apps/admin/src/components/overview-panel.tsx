'use client';

import type { ReactNode } from 'react';
import type { Overview, ServiceState } from '../client/admin-client';
import { fill } from '../i18n/messages';
import { type PanelProps, cardClass } from './panel';
import { ResourceView, useResource } from './resource';

function Tile({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={cardClass}>
      <h2 className="text-sm text-muted">{title}</h2>
      {children}
    </section>
  );
}

/** Summary of the organization; a tile whose service does not answer says so instead of a number. */
export function OverviewPanel({ client, organization, t, onError }: PanelProps) {
  const { state, reload } = useResource(() => client.overview(organization), [client, organization], onError);
  const status = (value: ServiceState) => (value === 'up' ? t.serviceUp : t.serviceDown);
  return (
    <ResourceView state={state} t={t} onRetry={reload}>
      {(overview: Overview) => {
        const { domains, users, retention, deniedLast24h, services } = overview;
        return (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Tile title={t.domains}>
              {domains ? (
                <p>
                  <strong className="text-2xl">{domains.total}</strong> ({domains.verified}{' '}
                  {t.overviewVerified})
                </p>
              ) : (
                <p>{t.unavailable}</p>
              )}
            </Tile>
            <Tile title={t.users}>
              {users ? (
                <p>
                  <strong className="text-2xl">{users.total}</strong> ({users.disabled} {t.overviewDisabled})
                </p>
              ) : (
                <p>{t.unavailable}</p>
              )}
            </Tile>
            <Tile title={t.policy}>
              <p>
                {retention
                  ? retention.retentionDays === null
                    ? t.overviewNoRetention
                    : fill(t.overviewRetention, { n: retention.retentionDays })
                  : t.unavailable}
              </p>
            </Tile>
            <Tile title={t.overviewDenied}>
              <p>
                <strong className="text-2xl">{deniedLast24h}</strong>
              </p>
            </Tile>
            <Tile title={t.services}>
              <p>
                {t.serviceControlPlane}: {status(services.controlPlane)}
              </p>
              <p>
                {t.serviceHome}: {status(services.home)}
              </p>
            </Tile>
          </div>
        );
      }}
    </ResourceView>
  );
}
