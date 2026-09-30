import { Alert, Button, Dialog, TextField } from '@nexus/react';
import { useState } from 'react';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { useMe, useSession } from '../session';
import { ErrorMessage, PageTitle, Section, useAction } from '../ui';
import { FamilySection } from './FamilySection';
import { SyncSection } from './SyncSection';

/** Grace period enforced by the API before erasure (PrivacyService.DELETION_GRACE_DAYS). */
export const DELETION_GRACE_DAYS = 14;

export function Privacy() {
  const { t, date } = useI18n();
  const me = useMe();
  const { api, reload } = useSession();
  const [ready, setReady] = useState<{ id: string; expiresAt: string }>();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');

  const prepare = useAction(async () => {
    const result = await call(api.client.POST('/v1/me/export'));
    setReady({ id: result.id, expiresAt: result.expiresAt });
  });

  // The export is fetched with the bearer token and handed to the browser as a file.
  const download = useAction(async (id: string) => {
    const document = await call(api.client.GET('/v1/me/export/{id}', { params: { path: { id } } }));
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(document, null, 2)], { type: 'application/json' }),
    );
    const link = Object.assign(globalThis.document.createElement('a'), {
      href: url,
      download: 'nexus-account-export.json',
    });
    link.click();
    URL.revokeObjectURL(url);
  });

  const schedule = useAction(async () => {
    await call(api.client.POST('/v1/me/deletion', { body: me.hasPassword ? { password } : {} }));
    setConfirming(false);
    setPassword('');
    await reload();
  });

  const cancel = useAction(async () => {
    await call(api.client.DELETE('/v1/me/deletion'));
    await reload();
  });

  return (
    <>
      <PageTitle>{t('privacy.title')}</PageTitle>
      <Section title={t('privacy.export')}>
        <p>{t('privacy.exportBody')}</p>
        <ErrorMessage message={prepare.message ?? download.message} />
        {ready ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm">
              {t('privacy.exportReady', { date: date(ready.expiresAt) })}
            </span>
            <Button
              variant="primary"
              loading={download.pending}
              onClick={() => void download.run(ready.id)}
            >
              {t('privacy.exportDownload')}
            </Button>
          </div>
        ) : (
          <div>
            <Button loading={prepare.pending} onClick={() => void prepare.run()}>
              {t('privacy.exportStart')}
            </Button>
          </div>
        )}
      </Section>
      <SyncSection />
      <FamilySection />
      <Section title={t('privacy.delete')}>
        {me.status === 'pending_deletion' && me.deletionScheduledAt ? (
          <Alert
            tone="warning"
            heading={t('privacy.deleteScheduled', { date: date(me.deletionScheduledAt) })}
          >
            <ErrorMessage message={cancel.message} />
            <Button variant="primary" loading={cancel.pending} onClick={() => void cancel.run()}>
              {t('privacy.deleteCancel')}
            </Button>
          </Alert>
        ) : (
          <>
            <p>{t('privacy.deleteBody', { days: DELETION_GRACE_DAYS })}</p>
            <div>
              <Button variant="danger" onClick={() => setConfirming(true)}>
                {t('privacy.delete')}
              </Button>
            </div>
          </>
        )}
      </Section>
      <Dialog
        closeLabel={t('common.close')}
        open={confirming}
        heading={t('privacy.delete')}
        onClose={() => setConfirming(false)}
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void schedule.run();
          }}
        >
          <p>{t('privacy.deleteBody', { days: DELETION_GRACE_DAYS })}</p>
          {me.hasPassword ? (
            <TextField
              label={t('privacy.deletePassword')}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onValueChange={setPassword}
            />
          ) : null}
          <ErrorMessage message={schedule.message} />
          <Button type="submit" variant="danger" loading={schedule.pending}>
            {t('privacy.deleteConfirm')}
          </Button>
        </form>
      </Dialog>
    </>
  );
}
