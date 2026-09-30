import { Alert, Badge, Button, EmptyState } from '@nexus/react';
import { useState } from 'react';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { useSession } from '../session';
import { ErrorMessage, Loadable, PageTitle, Section, useAction, useLoad } from '../ui';

/** Short, recognisable client description from a user agent (browser and system). */
export function describeUserAgent(userAgent: string | null): string {
  if (!userAgent) return '—';
  const browser =
    /NexusOne\/[\d.]+/.exec(userAgent)?.[0].replace('NexusOne', 'Nexus One') ??
    /Edg\/[\d.]+/.exec(userAgent)?.[0].replace('Edg', 'Edge') ??
    /Firefox\/[\d.]+/.exec(userAgent)?.[0] ??
    /Chrome\/[\d.]+/.exec(userAgent)?.[0] ??
    (/Version\/[\d.]+.*Safari/.test(userAgent) ? 'Safari' : undefined);
  const system = /Windows|Mac OS X|Android|iPhone|iPad|Linux/.exec(userAgent)?.[0];
  return [browser, system].filter(Boolean).join(' · ') || userAgent.slice(0, 60);
}

export function Sessions() {
  const { t, date } = useI18n();
  const { api } = useSession();
  const sessions = useLoad(() => call(api.client.GET('/v1/me/sessions')), [api]);
  const devices = useLoad(() => call(api.client.GET('/v1/me/devices')), [api]);
  const [revokedCount, setRevokedCount] = useState<number>();

  const revoke = useAction(async (id: string) => {
    await call(api.client.DELETE('/v1/me/sessions/{id}', { params: { path: { id } } }));
    sessions.reload();
  });
  const revokeOthers = useAction(async () => {
    setRevokedCount((await call(api.client.DELETE('/v1/me/sessions'))).revoked);
    sessions.reload();
  });
  const removeDevice = useAction(async (id: string) => {
    await call(api.client.DELETE('/v1/me/devices/{id}', { params: { path: { id } } }));
    devices.reload();
    sessions.reload();
  });

  return (
    <>
      <PageTitle>{t('nav.sessions')}</PageTitle>
      <Section
        title={t('sessions.title')}
        actions={
          <Button size="sm" loading={revokeOthers.pending} onClick={() => void revokeOthers.run()}>
            {t('sessions.revokeOthers')}
          </Button>
        }
      >
        {revokedCount !== undefined ? (
          <Alert tone="success" heading={t('sessions.revoked', { count: revokedCount })} />
        ) : null}
        <ErrorMessage message={revoke.message ?? revokeOthers.message} />
        <Loadable state={sessions.state} reload={sessions.reload}>
          {({ items }) => (
            <ul className="flex flex-col divide-y divide-border-default">
              {items.map((session) => (
                <li
                  key={session.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <div className="flex flex-col">
                    <span className="font-medium">
                      {session.device?.name ?? describeUserAgent(session.userAgent)}{' '}
                      {session.current ? <Badge tone="accent">{t('common.current')}</Badge> : null}
                    </span>
                    <span className="text-sm text-fg-muted">
                      {[
                        session.ip,
                        t('sessions.lastActive', { date: date(session.lastUsedAt) }),
                        t('sessions.started', { date: date(session.createdAt) }),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                  {session.current ? null : (
                    <Button size="sm" variant="ghost" onClick={() => void revoke.run(session.id)}>
                      {t('sessions.signOut')}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Loadable>
      </Section>
      <Section title={t('devices.title')}>
        <ErrorMessage message={removeDevice.message} />
        <Loadable state={devices.state} reload={devices.reload}>
          {({ items }) =>
            items.length === 0 ? (
              <EmptyState heading={t('devices.empty')} description={t('devices.emptyBody')} />
            ) : (
              <ul className="flex flex-col divide-y divide-border-default">
                {items.map((device) => (
                  <li
                    key={device.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div className="flex flex-col">
                      <span className="font-medium">{device.name}</span>
                      <span className="text-sm text-fg-muted">
                        {[
                          device.platform,
                          device.clientVersion,
                          t('sessions.lastActive', { date: date(device.lastSeenAt) }),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => void removeDevice.run(device.id)}
                    >
                      {t('common.remove')}
                    </Button>
                  </li>
                ))}
              </ul>
            )
          }
        </Loadable>
      </Section>
    </>
  );
}
