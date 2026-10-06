import { Alert, Avatar, Button, Select, TextField } from '@nexus/react';
import { useRef, useState, type FormEvent } from 'react';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { useMe, useSession } from '../session';
import { ErrorMessage, PageTitle, Section, useAction } from '../ui';

export function Profile() {
  const { t } = useI18n();
  const me = useMe();
  const { api, reload } = useSession();
  const [displayName, setDisplayName] = useState(me.displayName);
  const [locale, setLocale] = useState(me.locale);
  const [saved, setSaved] = useState(false);
  const [resent, setResent] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const save = useAction(async () => {
    await call(
      api.client.PATCH('/v1/me', { body: { displayName, locale: locale as 'pl' | 'en' } }),
    );
    await reload();
    setSaved(true);
  });

  const resend = useAction(async () => {
    await call(api.client.POST('/v1/me/email/resend-verification'));
    setResent(true);
  });

  const upload = useAction(async (image: File) => {
    const body = new FormData();
    body.append('file', image);
    await call(
      api.client.PUT('/v1/me/avatar', {
        body: body as never,
        bodySerializer: (value: unknown) => value as FormData,
      }),
    );
    await reload();
  });

  const removeAvatar = useAction(async () => {
    await call(api.client.DELETE('/v1/me/avatar'));
    await reload();
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    void save.run();
  };

  return (
    <>
      <PageTitle>{t('profile.title')}</PageTitle>
      {!me.emailVerified ? (
        <Alert tone="warning" heading={t('profile.unverified')}>
          {resent ? (
            <p>{t('profile.resent')}</p>
          ) : (
            <Button size="sm" loading={resend.pending} onClick={() => void resend.run()}>
              {t('profile.resend')}
            </Button>
          )}
          <ErrorMessage message={resend.message} />
        </Alert>
      ) : null}
      <Section title={t('profile.avatar')}>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar
            name={me.displayName}
            src={me.avatarFileId ? `/v1/avatars/${me.id}?v=${me.avatarFileId}` : undefined}
            size="xl"
          />
          <div className="flex flex-col gap-2">
            <input
              ref={file}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              className="sr-only"
              aria-label={t('profile.avatarUpload')}
              onChange={(event) => {
                const chosen = event.target.files?.[0];
                if (chosen) void upload.run(chosen);
                event.target.value = '';
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button loading={upload.pending} onClick={() => file.current?.click()}>
                {t('profile.avatarUpload')}
              </Button>
              {me.avatarFileId ? (
                <Button
                  variant="ghost"
                  loading={removeAvatar.pending}
                  onClick={() => void removeAvatar.run()}
                >
                  {t('profile.avatarRemove')}
                </Button>
              ) : null}
            </div>
            <p className="text-sm text-fg-muted">{t('profile.avatarHint')}</p>
          </div>
        </div>
        <ErrorMessage message={upload.message ?? removeAvatar.message} />
      </Section>
      <Section title={t('profile.title')}>
        <form className="flex max-w-md flex-col gap-4" onSubmit={submit} noValidate>
          <TextField label={t('signin.email')} value={me.email} readOnly />
          <TextField
            label={t('profile.name')}
            required
            value={displayName}
            onValueChange={setDisplayName}
            error={save.fieldError('/displayName')}
          />
          <Select
            label={t('profile.language')}
            value={locale}
            options={[
              { value: 'pl', label: 'Polski' },
              { value: 'en', label: 'English' },
            ]}
            onValueChange={setLocale}
          />
          <ErrorMessage message={save.fieldError('/displayName') ? undefined : save.message} />
          {saved ? <Alert tone="success" heading={t('profile.saved')} /> : null}
          <div>
            <Button type="submit" variant="primary" loading={save.pending}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Section>
    </>
  );
}
