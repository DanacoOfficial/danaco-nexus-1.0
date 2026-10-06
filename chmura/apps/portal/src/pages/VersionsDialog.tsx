import { Badge, Button, Dialog } from '@nexus/react';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { navigation } from '../navigation';
import { useApi } from '../session';
import { ErrorMessage, Loadable, useAction, useLoad } from '../ui';
import type { NodeView } from './Files';

export function VersionsDialog({
  node,
  onClose,
  onRestored,
}: {
  node: NodeView;
  onClose: () => void;
  onRestored: () => void;
}) {
  const { t, date, bytes } = useI18n();
  const api = useApi();
  const versions = useLoad(
    () => call(api.client.GET('/v1/files/{id}/versions', { params: { path: { id: node.id } } })),
    [api, node.id],
  );
  const restore = useAction(async (versionId: string) => {
    await call(
      api.client.POST('/v1/files/{id}/versions/{versionId}/restore', {
        params: { path: { id: node.id, versionId } },
      }),
    );
    versions.reload();
    onRestored();
  });
  const download = useAction(async (versionId: string) => {
    const link = await call(
      api.client.POST('/v1/files/{id}/link', {
        params: { path: { id: node.id }, query: { versionId } },
      }),
    );
    navigation.assign(link.url);
  });
  return (
    <Dialog
      closeLabel={t('common.close')}
      open
      heading={t('versions.title', { name: node.name })}
      onClose={onClose}
    >
      <ErrorMessage message={restore.message ?? download.message} />
      <Loadable state={versions.state} reload={versions.reload}>
        {({ items }) => (
          <ol className="flex flex-col divide-y divide-border-default">
            {items.map((version) => (
              <li
                key={version.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <span className="flex flex-col">
                  <span className="font-medium">
                    {t('versions.number', { n: version.versionNo })}{' '}
                    {version.current ? <Badge tone="accent">{t('versions.current')}</Badge> : null}
                  </span>
                  <span className="text-sm text-fg-muted">
                    {date(version.createdAt)} · {bytes(version.size)}
                  </span>
                </span>
                <span className="flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => void download.run(version.id)}>
                    {t('files.download')}
                  </Button>
                  {version.current ? null : (
                    <Button size="sm" onClick={() => void restore.run(version.id)}>
                      {t('versions.restore')}
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Loadable>
    </Dialog>
  );
}
