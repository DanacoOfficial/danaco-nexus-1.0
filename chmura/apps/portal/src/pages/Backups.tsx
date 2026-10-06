import { Button, EmptyState } from '@nexus/react';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { useApi } from '../session';
import { ErrorMessage, Loadable, PageTitle, useAction, useLoad } from '../ui';

/** Backups are downloaded with the bearer token (they are small archives, unlike user files). */
export function Backups() {
  const { t, date, bytes } = useI18n();
  const api = useApi();
  const backups = useLoad(() => call(api.client.GET('/v1/backups')), [api]);
  const download = useAction(async (id: string, name: string) => {
    const response = await api.client.GET('/v1/backups/{id}/content', {
      params: { path: { id } },
      parseAs: 'blob',
    });
    const blob = await call(Promise.resolve(response));
    const url = URL.createObjectURL(blob as Blob);
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    URL.revokeObjectURL(url);
  });
  const remove = useAction(async (id: string) => {
    await call(api.client.DELETE('/v1/backups/{id}', { params: { path: { id } } }));
    backups.reload();
  });
  return (
    <>
      <PageTitle>{t('backups.title')}</PageTitle>
      <ErrorMessage message={download.message ?? remove.message} />
      <Loadable state={backups.state} reload={backups.reload}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState heading={t('backups.empty')} description={t('backups.emptyBody')} />
          ) : (
            <ul className="flex flex-col divide-y divide-border-default">
              {items.map((backup) => (
                <li
                  key={backup.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <span className="flex flex-col">
                    <span className="font-medium">
                      {t('backups.profile', {
                        profile: backup.profileName,
                        device: backup.deviceName,
                      })}
                    </span>
                    <span className="text-sm text-fg-muted">
                      {date(backup.createdAt)} · {bytes(backup.size)}
                    </span>
                  </span>
                  <span className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        void download.run(backup.id, `${backup.profileName}.nexusbackup`)
                      }
                    >
                      {t('files.download')}
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => void remove.run(backup.id)}>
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
