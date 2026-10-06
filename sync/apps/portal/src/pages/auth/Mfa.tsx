import { Button, TextField } from '@nexus/react';
import { startAuthentication } from '@simplewebauthn/browser';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { call } from '../../api/client';
import { useI18n } from '../../i18n';
import { useSession } from '../../session';
import { ErrorMessage, useAction } from '../../ui';
import { AuthLayout } from './AuthLayout';

/** Second step of sign-in: authenticator code, backup code or passkey, as offered by the API. */
export function Mfa() {
  const { t } = useI18n();
  const { api, signedIn } = useSession();
  const [params] = useSearchParams();
  const challengeId = params.get('challenge') ?? '';
  const methods = (params.get('methods') ?? '').split(',').filter(Boolean);
  const [method, setMethod] = useState<'totp' | 'backup_code'>(
    methods.includes('totp') ? 'totp' : 'backup_code',
  );
  const [code, setCode] = useState('');

  // The signed-out route guard continues to `next` once the session is authenticated.
  const complete = (tokens: { accessToken: string; csrfToken: string }) => signedIn(tokens);

  const verify = useAction(async () => {
    await complete(
      await call(
        api.client.POST('/v1/auth/mfa/verify', {
          body: { challengeId, method, code: code.trim() },
        }),
      ),
    );
  });

  const passkey = useAction(async () => {
    const { handle, options } = await call(
      api.client.POST('/v1/auth/mfa/passkey/options', { body: { challengeId } }),
    );
    const response = await startAuthentication({ optionsJSON: options as never });
    await complete(
      await call(
        api.client.POST('/v1/auth/mfa/passkey/verify', {
          body: { challengeId, handle, response: response as never },
        }),
      ),
    );
  });

  if (!challengeId) return <Navigate to="/signin" replace />;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void verify.run();
  };

  return (
    <AuthLayout title={t('mfa.title')}>
      <ErrorMessage message={verify.message ?? passkey.message} />
      {methods.includes('totp') || methods.includes('backup_code') ? (
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <TextField
            label={method === 'totp' ? t('mfa.totp') : t('mfa.backup')}
            inputMode={method === 'totp' ? 'numeric' : 'text'}
            autoComplete="one-time-code"
            autoFocus
            required
            value={code}
            onValueChange={setCode}
          />
          <Button type="submit" variant="primary" loading={verify.pending}>
            {t('mfa.verify')}
          </Button>
          {methods.includes('totp') && methods.includes('backup_code') ? (
            <Button
              variant="ghost"
              onClick={() => {
                setMethod(method === 'totp' ? 'backup_code' : 'totp');
                setCode('');
              }}
            >
              {method === 'totp' ? t('mfa.useBackup') : t('mfa.useTotp')}
            </Button>
          ) : null}
        </form>
      ) : null}
      {methods.includes('passkey') ? (
        <Button variant="secondary" loading={passkey.pending} onClick={() => void passkey.run()}>
          {t('mfa.usePasskey')}
        </Button>
      ) : null}
      <Link className="text-sm" to="/signin">
        {t('common.cancel')}
      </Link>
    </AuthLayout>
  );
}
