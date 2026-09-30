import { Alert, Button, EmptyState } from '@nexus/react';
import { useState } from 'react';
import { call } from '../api/client';
import { useI18n, type MessageKey } from '../i18n';
import { useSession } from '../session';
import { ErrorMessage, Loadable, Section, useAction, useLoad } from '../ui';

/** Data types by EntitySpecifics field number (components/sync/protocol/entity_specifics.proto). */
const TYPE_LABELS: Record<number, MessageKey> = {
  32904: 'sync.type.bookmarks',
  45873: 'sync.type.passwords',
  37702: 'sync.type.settings',
  163425: 'sync.type.settings',
  963985: 'sync.type.history',
  50119: 'sync.type.tabs',
  48119: 'sync.type.extensions',
  96159: 'sync.type.extensions',
  41210: 'sync.type.themes',
  31729: 'sync.type.autofill',
  63951: 'sync.type.autofill',
  411028: 'sync.type.readingList',
  154522: 'sync.type.devices',
  500000001: 'sync.type.collections',
  500000002: 'sync.type.workspaces',
};

/** Items per category; several protocol types map to one category the user recognizes. */
export function groupSyncTypes(types: { dataType: number; items: number }[]) {
  const totals = new Map<MessageKey, number>();
  for (const { dataType, items } of types) {
    const label = TYPE_LABELS[dataType] ?? 'sync.type.other';
    totals.set(label, (totals.get(label) ?? 0) + items);
  }
  return [...totals];
}

export function SyncSection() {
  const { t, number } = useI18n();
  const { api } = useSession();
  const status = useLoad(() => call(api.client.GET('/v1/me/sync')), [api]);
  const [cleared, setCleared] = useState(false);
  const clear = useAction(async () => {
    await call(api.client.DELETE('/v1/me/sync'));
    setCleared(true);
    status.reload();
  });

  return (
    <Section
      title={t('sync.title')}
      actions={
        <Button size="sm" variant="danger" loading={clear.pending} onClick={() => void clear.run()}>
          {t('sync.clear')}
        </Button>
      }
    >
      <p>{t('sync.body')}</p>
      {cleared ? <Alert tone="success" heading={t('sync.cleared')} /> : null}
      <ErrorMessage message={clear.message} />
      <Loadable state={status.state} reload={status.reload}>
        {({ types }) =>
          types.length === 0 ? (
            <EmptyState heading={t('sync.empty')} />
          ) : (
            <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2">
              {groupSyncTypes(types).map(([label, items]) => (
                <div key={label} className="contents">
                  <dt>{t(label)}</dt>
                  <dd className="text-right tabular-nums">{number(items)}</dd>
                </div>
              ))}
            </dl>
          )
        }
      </Loadable>
    </Section>
  );
}
