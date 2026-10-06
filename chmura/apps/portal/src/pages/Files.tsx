import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  IconButton,
  Menu,
  Progress,
  TextField,
} from '@nexus/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { Upload } from 'tus-js-client';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { navigation } from '../navigation';
import { useApi } from '../session';
import { ErrorMessage, Loadable, PageTitle, useAction, useLoad } from '../ui';
import { ShareDialog } from './ShareDialog';
import { VersionsDialog } from './VersionsDialog';

export interface NodeView {
  id: string;
  parentId: string | null;
  kind: 'folder' | 'file';
  name: string;
  size: number;
  mimeType: string | null;
  scanStatus: 'pending' | 'clean' | 'infected' | 'unscanned' | null;
  trashedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface UploadState {
  name: string;
  progress: number;
  error?: string | undefined;
}

/** tus chunk size: several S3 parts per request keeps throughput high and retries cheap. */
export const UPLOAD_CHUNK_BYTES = 16 * 1024 * 1024;

/** How often a folder with files still being scanned is refreshed. */
export const SCAN_POLL_MS = 3000;

type Dialogs =
  | { kind: 'folder' }
  | { kind: 'rename'; node: NodeView }
  | { kind: 'move'; node: NodeView }
  | { kind: 'versions'; node: NodeView }
  | { kind: 'share'; node: NodeView }
  | undefined;

export function Files() {
  const { t, date, bytes } = useI18n();
  const api = useApi();
  const params = useParams();
  const folder = useLoad(async () => {
    const node = params.folderId
      ? await call(api.client.GET('/v1/nodes/{id}', { params: { path: { id: params.folderId } } }))
      : {
          ...(await call(api.client.GET('/v1/nodes/root'))),
          path: [] as { id: string; name: string }[],
        };
    const children = await call(
      api.client.GET('/v1/nodes/{id}/children', { params: { path: { id: node.id } } }),
    );
    return { node, children: children.items as NodeView[] };
  }, [api, params.folderId]);
  // Virus scans finish in the background: the folder refreshes while any file is still pending.
  const scanning =
    folder.state.status === 'ready' &&
    folder.state.data.children.some((child) => child.scanStatus === 'pending');
  const { reload } = folder;
  useEffect(() => {
    if (!scanning) return;
    const timer = setTimeout(reload, SCAN_POLL_MS);
    return () => clearTimeout(timer);
  }, [scanning, reload, folder.state]);
  const [dialog, setDialog] = useState<Dialogs>();
  const [menu, setMenu] = useState<string>();
  const [uploads, setUploads] = useState<UploadState[]>([]);
  const [uploaded, setUploaded] = useState<string>();
  const input = useRef<HTMLInputElement>(null);

  const upload = (files: FileList, parentId: string) => {
    for (const file of [...files]) {
      setUploads((all) => [...all, { name: file.name, progress: 0 }]);
      const update = (change: Partial<UploadState>) =>
        setUploads((all) => all.map((u) => (u.name === file.name ? { ...u, ...change } : u)));
      const job = new Upload(file, {
        endpoint: api.uploadEndpoint,
        chunkSize: UPLOAD_CHUNK_BYTES,
        retryDelays: [0, 1000, 3000, 10000],
        metadata: { filename: file.name, filetype: file.type, parentId },
        onBeforeRequest: async (request) => {
          request.setHeader('Authorization', `Bearer ${await api.cloudToken()}`);
        },
        onProgress: (sent, total) => update({ progress: total ? sent / total : 1 }),
        onError: (error) => update({ error: error.message }),
        onSuccess: () => {
          setUploads((all) => all.filter((u) => u.name !== file.name));
          setUploaded(file.name);
          folder.reload();
        },
      });
      job.start();
    }
  };

  const createFolder = useAction(async (parentId: string, name: string) => {
    await call(api.client.POST('/v1/folders', { body: { parentId, name } }));
    setDialog(undefined);
    folder.reload();
  });
  const rename = useAction(async (id: string, name: string) => {
    await call(api.client.PATCH('/v1/nodes/{id}', { params: { path: { id } }, body: { name } }));
    setDialog(undefined);
    folder.reload();
  });
  const move = useAction(async (id: string, parentId: string) => {
    await call(
      api.client.PATCH('/v1/nodes/{id}', { params: { path: { id } }, body: { parentId } }),
    );
    setDialog(undefined);
    folder.reload();
  });
  const trash = useAction(async (id: string) => {
    await call(api.client.DELETE('/v1/nodes/{id}', { params: { path: { id } } }));
    folder.reload();
  });
  const download = useAction(async (id: string) => {
    navigation.assign(
      (await call(api.client.POST('/v1/files/{id}/link', { params: { path: { id } } }))).url,
    );
  });

  const act = (node: NodeView, action: string) => {
    setMenu(undefined);
    if (action === 'download') void download.run(node.id);
    else if (action === 'delete') void trash.run(node.id);
    else setDialog({ kind: action as 'rename' | 'move' | 'versions' | 'share', node });
  };

  return (
    <>
      <Loadable state={folder.state} reload={folder.reload}>
        {({ node, children }) => (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <PageTitle>{node.parentId === null ? t('files.root') : node.name}</PageTitle>
              <div className="flex gap-2">
                <Button onClick={() => setDialog({ kind: 'folder' })}>
                  {t('files.newFolder')}
                </Button>
                <Button variant="primary" onClick={() => input.current?.click()}>
                  {t('files.upload')}
                </Button>
                <input
                  ref={input}
                  type="file"
                  multiple
                  className="sr-only"
                  aria-label={t('files.upload')}
                  onChange={(event) => {
                    if (event.target.files?.length) upload(event.target.files, node.id);
                    event.target.value = '';
                  }}
                />
              </div>
            </div>
            <nav aria-label={t('files.breadcrumbs')}>
              <ol className="flex flex-wrap gap-1 text-sm">
                <li>
                  <Link to="/">{t('files.root')}</Link>
                </li>
                {node.path.slice(1).map((crumb) => (
                  <li key={crumb.id}>
                    <span aria-hidden="true"> / </span>
                    {crumb.id === node.id ? (
                      <span aria-current="page">{crumb.name}</span>
                    ) : (
                      <Link to={`/f/${crumb.id}`}>{crumb.name}</Link>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
            {uploads.map((u) => (
              <div key={u.name} className="flex flex-col gap-1">
                <span className="text-sm">{t('files.uploading', { name: u.name })}</span>
                <Progress
                  value={Math.round(u.progress * 100)}
                  label={t('files.uploading', { name: u.name })}
                />
                <ErrorMessage message={u.error} />
              </div>
            ))}
            <p role="status" className="text-sm text-fg-muted">
              {uploaded ? t('files.uploaded', { name: uploaded }) : ''}
            </p>
            <ErrorMessage message={trash.message ?? download.message} />
            {children.length === 0 ? (
              <EmptyState heading={t('files.empty')} description={t('files.emptyBody')} />
            ) : (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-border-default text-sm text-fg-muted">
                    <th className="py-2 font-medium">{t('files.name')}</th>
                    <th className="hidden py-2 font-medium sm:table-cell">{t('files.size')}</th>
                    <th className="hidden py-2 font-medium md:table-cell">{t('files.modified')}</th>
                    <th className="py-2">
                      <span className="sr-only">{t('files.actions', { name: '' })}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {children.map((child) => (
                    <tr key={child.id} className="border-b border-border-default">
                      <td className="py-2">
                        <span className="flex flex-wrap items-center gap-2">
                          <span aria-hidden="true">{child.kind === 'folder' ? '📁' : '📄'}</span>
                          {child.kind === 'folder' ? (
                            <Link to={`/f/${child.id}`}>{child.name}</Link>
                          ) : (
                            <span>{child.name}</span>
                          )}
                          {child.scanStatus && child.scanStatus !== 'clean' ? (
                            <Badge tone={child.scanStatus === 'infected' ? 'danger' : 'warning'}>
                              {t(`files.scan.${child.scanStatus}`)}
                            </Badge>
                          ) : null}
                        </span>
                      </td>
                      <td className="hidden py-2 text-sm tabular-nums sm:table-cell">
                        {child.kind === 'file' ? bytes(child.size) : '—'}
                      </td>
                      <td className="hidden py-2 text-sm md:table-cell">{date(child.updatedAt)}</td>
                      <td className="relative py-2 text-right">
                        <IconButton
                          label={t('files.actions', { name: child.name })}
                          onClick={() => setMenu(child.id)}
                        >
                          <span aria-hidden="true">⋯</span>
                        </IconButton>
                        <Menu
                          open={menu === child.id}
                          label={t('files.actions', { name: child.name })}
                          items={[
                            ...(child.kind === 'file'
                              ? [{ id: 'download', label: t('files.download') }]
                              : []),
                            { id: 'rename', label: t('files.rename') },
                            { id: 'move', label: t('files.move') },
                            ...(child.kind === 'file'
                              ? [{ id: 'versions', label: t('files.versions') }]
                              : []),
                            { id: 'share', label: t('files.share') },
                            {
                              id: 'delete',
                              label: t('files.delete'),
                              tone: 'danger' as const,
                              separatorBefore: true,
                            },
                          ]}
                          onSelect={(action) => act(child, action)}
                          onClose={() => setMenu(undefined)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <NameDialog
              open={dialog?.kind === 'folder'}
              title={t('files.newFolder')}
              label={t('files.folderName')}
              initial=""
              action={createFolder}
              onSubmit={(name) => void createFolder.run(node.id, name)}
              onClose={() => setDialog(undefined)}
            />
            {dialog?.kind === 'rename' ? (
              <NameDialog
                open
                title={t('files.rename')}
                label={t('files.newName')}
                initial={dialog.node.name}
                action={rename}
                onSubmit={(name) => void rename.run(dialog.node.id, name)}
                onClose={() => setDialog(undefined)}
              />
            ) : null}
            {dialog?.kind === 'move' ? (
              <MoveDialog
                node={dialog.node}
                onMove={(target) => void move.run(dialog.node.id, target)}
                error={move.message}
                onClose={() => setDialog(undefined)}
              />
            ) : null}
            {dialog?.kind === 'versions' ? (
              <VersionsDialog
                node={dialog.node}
                onClose={() => setDialog(undefined)}
                onRestored={folder.reload}
              />
            ) : null}
            {dialog?.kind === 'share' ? (
              <ShareDialog node={dialog.node} onClose={() => setDialog(undefined)} />
            ) : null}
          </>
        )}
      </Loadable>
    </>
  );
}

function NameDialog({
  open,
  title,
  label,
  initial,
  action,
  onSubmit,
  onClose,
}: {
  open: boolean;
  title: string;
  label: string;
  initial: string;
  action: { pending: boolean; message: string | undefined };
  onSubmit: (name: string) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(initial);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(name);
  };
  return (
    <Dialog closeLabel={t('common.close')} open={open} heading={title} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <TextField label={label} required autoFocus value={name} onValueChange={setName} />
        <ErrorMessage message={action.message} />
        <Button type="submit" variant="primary" loading={action.pending}>
          {t('common.save')}
        </Button>
      </form>
    </Dialog>
  );
}

/** Folder picker: browse down from the root and move the item into the shown folder. */
function MoveDialog({
  node,
  onMove,
  error,
  onClose,
}: {
  node: NodeView;
  onMove: (folderId: string) => void;
  error: string | undefined;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const api = useApi();
  const [folderId, setFolderId] = useState<string>();
  const listing = useLoad(async () => {
    const current = folderId
      ? await call(api.client.GET('/v1/nodes/{id}', { params: { path: { id: folderId } } }))
      : await call(api.client.GET('/v1/nodes/root'));
    const children = await call(
      api.client.GET('/v1/nodes/{id}/children', { params: { path: { id: current.id } } }),
    );
    return {
      current,
      folders: (children.items as NodeView[]).filter(
        (c) => c.kind === 'folder' && c.id !== node.id,
      ),
    };
  }, [api, folderId]);
  return (
    <Dialog closeLabel={t('common.close')} open heading={t('files.move')} onClose={onClose}>
      <Loadable state={listing.state} reload={listing.reload}>
        {({ current, folders }) => (
          <div className="flex flex-col gap-3">
            <p className="font-medium">
              {current.parentId === null ? t('files.root') : current.name}
            </p>
            <ul className="flex flex-col gap-1">
              {current.parentId !== null ? (
                <li>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFolderId(current.parentId ?? undefined)}
                  >
                    ..
                  </Button>
                </li>
              ) : null}
              {folders.map((f) => (
                <li key={f.id}>
                  <Button variant="ghost" size="sm" onClick={() => setFolderId(f.id)}>
                    📁 {f.name}
                  </Button>
                </li>
              ))}
            </ul>
            <ErrorMessage message={error} />
            <Button variant="primary" onClick={() => onMove(current.id)}>
              {t('files.moveHere')}
            </Button>
          </div>
        )}
      </Loadable>
    </Dialog>
  );
}
