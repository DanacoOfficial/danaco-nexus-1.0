import { Button, TextField } from '@nexus/react';
import { startAuthentication } from '@simplewebauthn/browser';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ApiError, call } from '../../api/client';
import { useI18n } from '../../i18n';
import { useSession } from '../../session';
import { ErrorMessage, useAction, useLoad, useProblemMessage } from '../../ui';
import { AuthLayout, safeNext } from './AuthLayout';

const PROVIDER_NAMES: Record<string, string> = {
  google: 'Google',
  microsoft: 'Microsoft',
  apple: 'Apple',
  github: 'GitHub',
};

type LoginResult =
  | { status: 'authenticated'; accessToken: string; csrfToken: string }
  | { status: 'mfa_required'; challengeId: string; methods: string[] };

export function SignIn() {
  const { t } = useI18n();
  const { api, signedIn } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sso, setSso] = useState<{ name: string; startUrl: string }>();
  const problemMessage = useProblemMessage();
  const redirectError = params.get('error');
  const providers = useLoad(() => call(api.client.GET('/v1/auth/providers')), [api]);

  const finish = async (result: LoginResult) => {
    if (result.status === 'mfa_required') {
      const query = new URLSearchParams({
        challenge: result.challengeId,
        methods: result.methods.join(','),
        next,
      });
      navigate(`/signin/mfa?${query}`);
      return;
    }
    // The signed-out route guard sends the now authenticated visitor on to `next`.
    await signedIn(result);
  };

  const login = useAction(async () => {
    await finish(
      (await call(api.client.POST('/v1/auth/login', { body: { email, password } }))) as LoginResult,
    );
  });

  const passkey = useAction(async () => {
    const { handle, options } = await call(api.client.POST('/v1/auth/passkeys/options'));
    const response = await startAuthentication({ optionsJSON: options as never });
    await finish(
      (await call(
        api.client.POST('/v1/auth/passkeys/verify', {
          body: { handle, response: response as never },
        }),
      )) as LoginResult,
    );
  });

  const discover = async () => {
    if (!email.includes('@')) return setSso(undefined);
    try {
      const found = await call(
        api.client.GET('/v1/auth/sso/discover', { params: { query: { email } } as never }),
      );
      setSso(
        found.sso
          ? { name: found.name, startUrl: `${found.startUrl}?next=${encodeURIComponent(next)}` }
          : undefined,
      );
    } catch {
      setSso(undefined);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void login.run();
  };

  // External sign-in flows come back from the API with ?error=<problem code>.
  const redirectProblem = redirectError
    ? problemMessage(
        new ApiError({
          type: 'about:blank',
          title: t('error.title'),
          status: 401,
          code: redirectError,
        }),
      )
    : undefined;
  const error = login.message ?? passkey.message ?? redirectProblem;

  return (
    <AuthLayout title={t('signin.title')}>
      <ErrorMessage message={error} />
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <TextField
          label={t('signin.email')}
          type="email"
          autoComplete="username webauthn"
          required
          value={email}
          onValueChange={setEmail}
          onBlur={() => void discover()}
          error={login.fieldError('/email')}
        />
        {sso ? (
          <a className="nx-button" data-variant="primary" data-size="md" href={sso.startUrl}>
            <span className="nx-button__label">{t('signin.sso', { name: sso.name })}</span>
          </a>
        ) : null}
        <TextField
          label={t('signin.password')}
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onValueChange={setPassword}
        />
        <Button type="submit" variant="primary" loading={login.pending}>
          {t('signin.submit')}
        </Button>
      </form>
      <div className="flex items-center gap-3 text-sm text-fg-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-border-default" />
        {t('signin.or')}
        <span className="h-px flex-1 bg-border-default" />
      </div>
      <div className="flex flex-col gap-2">
        <Button variant="secondary" loading={passkey.pending} onClick={() => void passkey.run()}>
          {t('signin.passkey')}
        </Button>
        {providers.state.status === 'ready'
          ? providers.state.data.providers.map((provider) => (
              <a
                key={provider}
                className="nx-button"
                data-variant="secondary"
                data-size="md"
                href={`/v1/auth/oidc/${provider}/authorize?next=${encodeURIComponent(next)}`}
              >
                <span className="nx-button__label">
                  {t('signin.provider', { provider: PROVIDER_NAMES[provider] ?? provider })}
                </span>
              </a>
            ))
          : null}
      </div>
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <Link to="/forgot-password">{t('signin.forgot')}</Link>
        <Link to="/register">{t('signin.register')}</Link>
      </div>
    </AuthLayout>
  );
}
