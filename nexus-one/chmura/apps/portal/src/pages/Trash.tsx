import { Button, EmptyState } from '@nexus/react';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { useApi } from '../session';
import { ErrorMessage, Loadable, PageTitle, useAction, useLoad } from '../ui';

export function Trash() {
  const { t, date, bytes } = useI18n();
  const api = useApi();
  const trash = useLoad(() => call(api.client.GET('/v1/trash')), [api]);
  const restore = useAction(async (id: string) => {
    await call(api.client.POST('/v1/trash/{id}/restore', { params: { path: { id } } }));
    trash.reload();
  });
  const purge = useAction(async (id: string) => {
    await call(api.client.DELETE('/v1/trash/{id}', { params: { path: { id } } }));
    trash.reload();
  });
  const empty = useAction(async () => {
    await call(api.client.DELETE('/v1/trash'));
    trash.reload();
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>{t('trash.title')}</PageTitle>
        <Button variant="danger" loading={empty.pending} onClick={() => void empty.run()}>
          {t('trash.emptyAll')}
        </Button>
      </div>
      <ErrorMessage message={restore.message ?? purge.message ?? empty.message} />
      <Loadable state={trash.state} reload={trash.reload}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState heading={t('trash.empty')} description={t('trash.emptyBody')} />
          ) : (
            <ul className="flex flex-col divide-y divide-border-default">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <span className="flex flex-col">
                    <span className="font-medium">
                      <span aria-hidden="true">{item.kind === 'folder' ? '📁 ' : '📄 '}</span>
                      {item.name}
                    </span>
                    <span className="text-sm text-fg-muted">
                      {t('trash.deleted', { date: date(item.trashedAt!) })}
                      {item.kind === 'file' ? ` · ${bytes(item.size)}` : ''}
                    </span>
                  </span>
                  <span className="flex gap-2">
                    <Button size="sm" onClick={() => void restore.run(item.id)}>
                      {t('trash.restore')}
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => void purge.run(item.id)}>
                      {t('trash.purge')}
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )
        }
      </Loadable>
    </>
  );
}
