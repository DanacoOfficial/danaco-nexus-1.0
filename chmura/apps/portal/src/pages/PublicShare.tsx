import { Button, EmptyState, TextField } from '@nexus/react';
import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { useApi } from '../session';
import { ErrorMessage, Loadable, useAction, useLoad } from '../ui';

/**
 * Page behind a share link (no sign-in). Content is opened by navigating to the API URL, so the
 * browser streams downloads itself; password-protected links carry the unlock grant in the URL.
 */
export function PublicShare() {
  const { t, bytes } = useI18n();
  const api = useApi();
  const { token = '' } = useParams();
  const [grant, setGrant] = useState<string>();
  const [password, setPassword] = useState('');
  const [folderId, setFolderId] = useState<string>();
  const share = useLoad(
    () => call(api.client.GET('/v1/public/shares/{token}', { params: { path: { token } } })),
    [api, token],
  );
  const unlock = useAction(async () => {
    setGrant(
      (
        await call(
          api.client.POST('/v1/public/shares/{token}/unlock', {
            params: { path: { token } },
            body: { password },
          }),
        )
      ).grant,
    );
  });
  const [replaced, setReplaced] = useState(false);
  const replace = useAction(async (fileId: string, file: File) => {
    setReplaced(false);
    await call(
      api.client.PUT('/v1/public/shares/{token}/files/{fileId}/content', {
        params: { path: { token, fileId } },
        headers: {
          'content-type': 'application/octet-stream',
          ...(grant ? { 'x-share-grant': grant } : {}),
        },
        body: file as never,
        bodySerializer: (body: unknown) => body as BodyInit,
      }),
    );
    setReplaced(true);
    share.reload();
  });
  const contentUrl = (fileId: string) =>
    `${api.publicBase}/v1/public/shares/${encodeURIComponent(token)}/files/${fileId}/content${grant ? `?grant=${encodeURIComponent(grant)}` : ''}`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void unlock.run();
  };

  return (
    <main id="content" className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <div className="flex items-center gap-3">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width={36} height={36} />
        <span className="font-semibold">{t('app.name')}</span>
      </div>
      <Loadable state={share.state} reload={share.reload}>
        {(info) => (
          <section className="nx-card flex flex-col gap-4" aria-label={t('public.title')}>
            <h1 className="text-2xl font-semibold">{info.node.name}</h1>
            {info.passwordProtected && !grant ? (
              <form className="flex max-w-sm flex-col gap-3" onSubmit={submit} noValidate>
                <p>{t('public.locked')}</p>
                <TextField
                  label={t('public.password')}
                  type="password"
                  value={password}
                  onValueChange={setPassword}
                />
                <ErrorMessage message={unlock.message} />
                <Button type="submit" variant="primary" loading={unlock.pending}>
                  {t('public.unlock')}
                </Button>
              </form>
            ) : info.node.kind === 'file' ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm text-fg-muted">{bytes(info.node.size)}</span>
                <a
                  className="nx-button"
                  data-variant="primary"
                  data-size="md"
                  href={contentUrl(info.node.id)}
                >
                  <span className="nx-button__label">
                    {info.permission === 'download' ? t('files.download') : t('share.view')}
                  </span>
                </a>
                {info.permission === 'edit' ? (
                  <label className="nx-button" data-variant="secondary" data-size="md">
                    <span className="nx-button__label">{t('public.replace')}</span>
                    <input
                      type="file"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.currentTarget.files?.[0];
                        if (file) void replace.run(info.node.id, file);
                      }}
                    />
                  </label>
                ) : null}
                <ErrorMessage message={replace.message} />
                {replaced ? <p role="status">{t('public.replaced')}</p> : null}
              </div>
            ) : (
              <SharedFolder
                token={token}
                grant={grant}
                folderId={folderId}
                onOpen={setFolderId}
                contentUrl={contentUrl}
              />
            )}
          </section>
        )}
      </Loadable>
    </main>
  );
}

function SharedFolder({
  token,
  grant,
  folderId,
  onOpen,
  contentUrl,
}: {
  token: string;
  grant: string | undefined;
  folderId: string | undefined;
  onOpen: (id: string | undefined) => void;
  contentUrl: (fileId: string) => string;
}) {
  const { t, bytes } = useI18n();
  const api = useApi();
  const items = useLoad(
    () =>
      call(
        api.client.GET('/v1/public/shares/{token}/items', {
          params: {
            path: { token },
            query: folderId ? { folderId } : {},
            header: grant ? { 'x-share-grant': grant } : {},
          } as never,
        }),
      ),
    [api, token, grant, folderId],
  );
  return (
    <>
      <h2 className="font-semibold">{t('public.folder')}</h2>
      {folderId ? (
        <div>
          <Button size="sm" variant="ghost" onClick={() => onOpen(undefined)}>
            ..
          </Button>
        </div>
      ) : null}
      <Loadable state={items.state} reload={items.reload}>
        {({ items: children }) =>
          children.length === 0 ? (
            <EmptyState heading={t('files.empty')} />
          ) : (
            <ul className="flex flex-col divide-y divide-border-default">
              {children.map((child) => (
                <li
                  key={child.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  {child.kind === 'folder' ? (
                    <Button variant="ghost" size="sm" onClick={() => onOpen(child.id)}>
                      📁 {child.name}
                    </Button>
                  ) : (
                    <>
                      <span>📄 {child.name}</span>
                      <span className="flex items-center gap-3 text-sm">
                        <span className="tabular-nums text-fg-muted">{bytes(child.size)}</span>
                        <a href={contentUrl(child.id)}>{t('files.download')}</a>
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </Loadable>
    </>
  );
}
