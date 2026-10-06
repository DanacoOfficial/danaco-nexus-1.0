import { Button, EmptyState } from '@nexus/react';
import { useState } from 'react';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { useSession } from '../session';
import { ErrorMessage, Loadable, PageTitle, useAction, useLoad } from '../ui';
import { describeUserAgent } from './Sessions';

type Event = {
  id: number;
  type: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
};

/** Event types are stable identifiers; they read well once underscores become spaces. */
export function eventLabel(type: string): string {
  const text = type.replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function Activity() {
  const { t, date } = useI18n();
  const { api } = useSession();
  const [older, setOlder] = useState<Event[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const first = useLoad(async () => {
    const page = await call(
      api.client.GET('/v1/me/audit', { params: { query: { limit: 50 } } as never }),
    );
    setOlder([]);
    setCursor(page.nextCursor);
    return page.items;
  }, [api]);
  // Only reachable from the "Show older" button, which exists only while a cursor does.
  const more = useAction(async () => {
    const page = await call(
      api.client.GET('/v1/me/audit', {
        params: { query: { limit: 50, before: Number(cursor) } } as never,
      }),
    );
    setOlder((previous) => [...previous, ...page.items]);
    setCursor(page.nextCursor);
  });

  return (
    <>
      <PageTitle>{t('activity.title')}</PageTitle>
      <Loadable state={first.state} reload={first.reload}>
        {(items) => {
          const events = [...items, ...older];
          if (events.length === 0) return <EmptyState heading={t('activity.empty')} />;
          return (
            <section className="nx-card" aria-label={t('activity.title')}>
              <ol className="flex flex-col divide-y divide-border-default">
                {events.map((event) => (
                  <li key={event.id} className="flex flex-wrap justify-between gap-2 py-3">
                    <span className="font-medium">{eventLabel(event.type)}</span>
                    <span className="text-sm text-fg-muted">
                      {[date(event.createdAt), event.ip, describeUserAgent(event.userAgent)]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </li>
                ))}
              </ol>
              <ErrorMessage message={more.message} />
              {cursor ? (
                <Button className="mt-4" loading={more.pending} onClick={() => void more.run()}>
                  {t('activity.more')}
                </Button>
              ) : null}
            </section>
          );
        }}
      </Loadable>
    </>
  );
}
