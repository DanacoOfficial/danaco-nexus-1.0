import { Alert, Badge, Button, Dialog, Select, TextField } from '@nexus/react';
import { useState, type FormEvent } from 'react';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { useApi } from '../session';
import { ErrorMessage, Loadable, useAction, useLoad } from '../ui';
import type { NodeView } from './Files';

export function ShareDialog({ node, onClose }: { node: NodeView; onClose: () => void }) {
  const { t, date } = useI18n();
  const api = useApi();
  const links = useLoad(
    () => call(api.client.GET('/v1/nodes/{id}/shares', { params: { path: { id: node.id } } })),
    [api, node.id],
  );
  const [form, setForm] = useState({ permission: 'view', password: '', expiresAt: '' });
  const [created, setCreated] = useState<string>();
  const [copied, setCopied] = useState(false);

  const create = useAction(async () => {
    const share = await call(
      api.client.POST('/v1/nodes/{id}/shares', {
        params: { path: { id: node.id } },
        body: {
          permission: form.permission as 'view' | 'download' | 'edit',
          ...(form.password ? { password: form.password } : {}),
          ...(form.expiresAt ? { expiresAt: new Date(form.expiresAt).toISOString() } : {}),
        },
      }),
    );
    setCreated(share.url);
    setCopied(false);
    links.reload();
  });
  const revoke = useAction(async (id: string) => {
    await call(api.client.DELETE('/v1/shares/{id}', { params: { path: { id } } }));
    links.reload();
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void create.run();
  };

  return (
    <Dialog
      closeLabel={t('common.close')}
      open
      heading={t('share.title', { name: node.name })}
      onClose={onClose}
    >
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <Select
          label={t('share.permission')}
          value={form.permission}
          options={[
            { value: 'view', label: t('share.view') },
            { value: 'download', label: t('share.download') },
            // Replacing content applies to a single file, not to a folder.
            ...(node.kind === 'file' ? [{ value: 'edit', label: t('share.edit') }] : []),
          ]}
          onValueChange={(permission) => setForm({ ...form, permission })}
        />
        <TextField
          label={t('share.password')}
          type="password"
          autoComplete="new-password"
          value={form.password}
          onValueChange={(password) => setForm({ ...form, password })}
          error={create.fieldError('/password')}
        />
        <TextField
          label={t('share.expires')}
          type="datetime-local"
          value={form.expiresAt}
          onValueChange={(expiresAt) => setForm({ ...form, expiresAt })}
        />
        <ErrorMessage message={create.fieldError('/password') ? undefined : create.message} />
        <Button type="submit" variant="primary" loading={create.pending}>
          {t('share.create')}
        </Button>
      </form>
      {created ? (
        <Alert tone="success" heading={t('share.link')}>
          <code className="block break-all">{created}</code>
          <Button
            size="sm"
            onClick={() => {
              void navigator.clipboard.writeText(created).then(() => setCopied(true));
            }}
          >
            {copied ? t('common.copied') : t('common.copy')}
          </Button>
        </Alert>
      ) : null}
      <h3 className="mt-4 font-semibold">{t('share.active')}</h3>
      <ErrorMessage message={revoke.message} />
      <Loadable state={links.state} reload={links.reload}>
        {({ items }) =>
          items.length === 0 ? (
            <p className="text-sm text-fg-muted">{t('share.none')}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border-default">
              {items.map((link) => (
                <li
                  key={link.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <span className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge>{t(`share.${link.permission}`)}</Badge>
                    {link.passwordProtected ? (
                      <Badge tone="info">{t('share.protected')}</Badge>
                    ) : null}
                    {link.expiresAt ? (
                      <span>{t('share.expiresAt', { date: date(link.expiresAt) })}</span>
                    ) : null}
                  </span>
                  <Button size="sm" variant="danger" onClick={() => void revoke.run(link.id)}>
                    {t('share.revoke')}
                  </Button>
                </li>
              ))}
            </ul>
          )
        }
      </Loadable>
    </Dialog>
  );
}
