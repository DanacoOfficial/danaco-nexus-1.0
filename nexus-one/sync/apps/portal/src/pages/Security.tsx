import { Alert, Badge, Button, Dialog, EmptyState, TextField } from '@nexus/react';
import { startRegistration } from '@simplewebauthn/browser';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { externalNavigation } from '../navigation';
import { useMe, useSession } from '../session';
import { ErrorMessage, Loadable, PageTitle, Section, useAction, useLoad } from '../ui';

const PROVIDER_NAMES: Record<string, string> = {
  google: 'Google',
  microsoft: 'Microsoft',
  apple: 'Apple',
  github: 'GitHub',
};
const providerName = (id: string) => PROVIDER_NAMES[id] ?? id;

function BackupCodes({ codes }: { codes: string[] }) {
  const { t } = useI18n();
  return (
    <Alert tone="warning" heading={t('security.backupSave')}>
      <ul className="grid grid-cols-2 gap-1 font-mono">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <Button size="sm" onClick={() => void navigator.clipboard.writeText(codes.join('\n'))}>
        {t('common.copy')}
      </Button>
    </Alert>
  );
}

function PasswordSection() {
  const { t } = useI18n();
  const me = useMe();
  const { api, reload } = useSession();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [done, setDone] = useState(false);
  const change = useAction(async () => {
    await call(
      api.client.POST('/v1/me/password', {
        body: { ...(me.hasPassword ? { currentPassword: current } : {}), newPassword: next },
      }),
    );
    setCurrent('');
    setNext('');
    setDone(true);
    await reload();
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setDone(false);
    void change.run();
  };
  return (
    <Section title={t('security.password')}>
      <form className="flex max-w-md flex-col gap-4" onSubmit={submit} noValidate>
        {me.hasPassword ? (
          <TextField
            label={t('security.currentPassword')}
            type="password"
            autoComplete="current-password"
            required
            value={current}
            onValueChange={setCurrent}
          />
        ) : null}
        <TextField
          label={t('security.newPassword')}
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          hint={t('register.passwordHint')}
          value={next}
          onValueChange={setNext}
          error={change.fieldError('/newPassword')}
        />
        <ErrorMessage message={change.fieldError('/newPassword') ? undefined : change.message} />
        {done ? <Alert tone="success" heading={t('security.passwordChanged')} /> : null}
        <div>
          <Button type="submit" variant="primary" loading={change.pending}>
            {me.hasPassword ? t('common.save') : t('security.setPassword')}
          </Button>
        </div>
      </form>
    </Section>
  );
}

function AuthenticatorSection() {
  const { t } = useI18n();
  const me = useMe();
  const { api, reload } = useSession();
  const [setup, setSetup] = useState<{ qrCodeDataUrl: string; secret: string }>();
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState<string[]>();

  const start = useAction(async () =>
    setSetup(await call(api.client.POST('/v1/me/mfa/totp/setup'))),
  );
  const confirm = useAction(async () => {
    const result = await call(api.client.POST('/v1/me/mfa/totp/confirm', { body: { code } }));
    setCodes(result.backupCodes);
    setSetup(undefined);
    setCode('');
    await reload();
  });
  const disable = useAction(async () => {
    await call(api.client.DELETE('/v1/me/mfa/totp'));
    setCodes(undefined);
    await reload();
  });
  const regenerate = useAction(async () => {
    setCodes((await call(api.client.POST('/v1/me/mfa/backup-codes'))).backupCodes);
    await reload();
  });

  return (
    <Section
      title={t('security.totp')}
      actions={
        <Badge tone={me.mfa.totp ? 'success' : 'neutral'}>
          {me.mfa.totp ? t('security.totpOn') : t('security.totpOff')}
        </Badge>
      }
    >
      <ErrorMessage message={start.message ?? disable.message ?? regenerate.message} />
      {codes ? <BackupCodes codes={codes} /> : null}
      {me.mfa.totp ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-fg-muted">
            {t('security.backupRemaining', { count: me.mfa.backupCodesRemaining })}
          </span>
          <Button size="sm" loading={regenerate.pending} onClick={() => void regenerate.run()}>
            {t('security.backupRegenerate')}
          </Button>
          <Button
            size="sm"
            variant="danger"
            loading={disable.pending}
            onClick={() => void disable.run()}
          >
            {t('security.totpDisable')}
          </Button>
        </div>
      ) : (
        <div>
          <Button variant="primary" loading={start.pending} onClick={() => void start.run()}>
            {t('security.totpEnable')}
          </Button>
        </div>
      )}
      <Dialog
        closeLabel={t('common.close')}
        open={setup !== undefined}
        heading={t('security.totp')}
        onClose={() => setSetup(undefined)}
      >
        {setup ? (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void confirm.run();
            }}
          >
            <p>{t('security.totpScan')}</p>
            <img
              src={setup.qrCodeDataUrl}
              alt=""
              width={200}
              height={200}
              className="self-center"
            />
            <p className="text-sm">
              {t('security.totpSecret')}: <code className="break-all">{setup.secret}</code>
            </p>
            <TextField
              label={t('security.code')}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              required
              value={code}
              onValueChange={setCode}
            />
            <ErrorMessage message={confirm.message} />
            <Button type="submit" variant="primary" loading={confirm.pending}>
              {t('mfa.verify')}
            </Button>
          </form>
        ) : null}
      </Dialog>
    </Section>
  );
}

function PasskeysSection() {
  const { t, date } = useI18n();
  const { api, reload } = useSession();
  const passkeys = useLoad(() => call(api.client.GET('/v1/me/passkeys')), [api]);
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<{ id: string; name: string }>();

  const add = useAction(async () => {
    const { handle, options } = await call(api.client.POST('/v1/me/passkeys/options'));
    const response = await startRegistration({ optionsJSON: options as never });
    await call(
      api.client.POST('/v1/me/passkeys', { body: { handle, name, response: response as never } }),
    );
    setAdding(false);
    setName('');
    passkeys.reload();
    await reload();
  });
  const rename = useAction(async () => {
    if (!renaming) return;
    await call(
      api.client.PATCH('/v1/me/passkeys/{id}', {
        params: { path: { id: renaming.id } },
        body: { name: renaming.name },
      }),
    );
    setRenaming(undefined);
    passkeys.reload();
  });
  const remove = useAction(async (id: string) => {
    await call(api.client.DELETE('/v1/me/passkeys/{id}', { params: { path: { id } } }));
    passkeys.reload();
    await reload();
  });

  return (
    <Section
      title={t('security.passkeys')}
      actions={
        <Button size="sm" variant="primary" onClick={() => setAdding(true)}>
          {t('security.passkeyAdd')}
        </Button>
      }
    >
      <ErrorMessage message={remove.message} />
      <Loadable state={passkeys.state} reload={passkeys.reload}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState
              heading={t('security.passkeysEmpty')}
              description={t('security.passkeysEmptyBody')}
            />
          ) : (
            <ul className="flex flex-col divide-y divide-border-default">
              {items.map((passkey) => (
                <li
                  key={passkey.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <div className="flex flex-col">
                    <span className="font-medium">
                      {passkey.name}{' '}
                      {passkey.backupState ? (
                        <Badge tone="info">{t('security.passkeySynced')}</Badge>
                      ) : null}
                    </span>
                    <span className="text-sm text-fg-muted">
                      {t('security.lastUsed', {
                        date: passkey.lastUsedAt ? date(passkey.lastUsedAt) : t('common.never'),
                      })}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setRenaming({ id: passkey.id, name: passkey.name })}
                    >
                      {t('security.passkeyRename')}
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => void remove.run(passkey.id)}>
                      {t('common.remove')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Loadable>
      <Dialog
        closeLabel={t('common.close')}
        open={adding}
        heading={t('security.passkeyAdd')}
        onClose={() => setAdding(false)}
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void add.run();
          }}
        >
          <TextField
            label={t('security.passkeyName')}
            required
            maxLength={64}
            value={name}
            onValueChange={setName}
          />
          <ErrorMessage message={add.message} />
          <Button type="submit" variant="primary" loading={add.pending}>
            {t('common.continue')}
          </Button>
        </form>
      </Dialog>
      <Dialog
        closeLabel={t('common.close')}
        open={renaming !== undefined}
        heading={t('security.passkeyRename')}
        onClose={() => setRenaming(undefined)}
      >
        {renaming ? (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void rename.run();
            }}
          >
            <TextField
              label={t('security.passkeyName')}
              required
              maxLength={64}
              value={renaming.name}
              onValueChange={(value) => setRenaming({ ...renaming, name: value })}
            />
            <ErrorMessage message={rename.message} />
            <Button type="submit" variant="primary" loading={rename.pending}>
              {t('common.save')}
            </Button>
          </form>
        ) : null}
      </Dialog>
    </Section>
  );
}

function IdentitiesSection() {
  const { t, date } = useI18n();
  const { api } = useSession();
  const [params] = useSearchParams();
  const data = useLoad(
    async () => ({
      links: (await call(api.client.GET('/v1/me/identities'))).items,
      providers: (await call(api.client.GET('/v1/auth/providers'))).providers,
    }),
    [api],
  );
  const link = useAction(async (provider: string) => {
    const { redirectUrl } = await call(
      api.client.POST('/v1/me/identities/{provider}/link', { params: { path: { provider } } }),
    );
    externalNavigation.assign(redirectUrl);
  });
  const unlink = useAction(async (id: string) => {
    await call(api.client.DELETE('/v1/me/identities/{id}', { params: { path: { id } } }));
    data.reload();
  });
  const linked = params.get('linked');

  return (
    <Section title={t('security.identities')}>
      {linked ? (
        <Alert tone="success" heading={t('security.linked', { provider: providerName(linked) })} />
      ) : null}
      <ErrorMessage message={link.message ?? unlink.message} />
      <Loadable state={data.state} reload={data.reload}>
        {({ links, providers }) => (
          <>
            {links.length === 0 ? (
              <p className="text-sm text-fg-muted">{t('security.identitiesEmpty')}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border-default">
                {links.map((identity) => (
                  <li
                    key={identity.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div className="flex flex-col">
                      <span className="font-medium">{providerName(identity.provider)}</span>
                      <span className="text-sm text-fg-muted">
                        {identity.email ?? ''} · {date(identity.createdAt)}
                      </span>
                    </div>
                    <Button size="sm" variant="danger" onClick={() => void unlink.run(identity.id)}>
                      {t('common.remove')}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              {providers
                .filter((provider) => !links.some((l) => l.provider === provider))
                .map((provider) => (
                  <Button key={provider} size="sm" onClick={() => void link.run(provider)}>
                    {t('security.link', { provider: providerName(provider) })}
                  </Button>
                ))}
            </div>
          </>
        )}
      </Loadable>
    </Section>
  );
}

export function Security() {
  const { t } = useI18n();
  return (
    <>
      <PageTitle>{t('security.title')}</PageTitle>
      <PasswordSection />
      <AuthenticatorSection />
      <PasskeysSection />
      <IdentitiesSection />
    </>
  );
}
