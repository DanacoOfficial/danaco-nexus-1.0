import { Alert, Button, Select, Spinner, TextField } from '@nexus/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { call } from '../../api/client';
import { useI18n } from '../../i18n';
import { useSession } from '../../session';
import { ErrorMessage, useAction } from '../../ui';
import { AuthLayout } from './AuthLayout';

export function Register() {
  const { t, locale } = useI18n();
  const { api } = useSession();
  const [form, setForm] = useState({ displayName: '', email: '', password: '', locale });
  const [sent, setSent] = useState(false);
  const action = useAction(async () => {
    await call(api.client.POST('/v1/auth/register', { body: form }));
    setSent(true);
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void action.run();
  };
  if (sent)
    return (
      <AuthLayout title={t('register.sent')}>
        <p>{t('register.sentBody', { email: form.email })}</p>
        <Link to="/signin">{t('register.haveAccount')}</Link>
      </AuthLayout>
    );
  return (
    <AuthLayout title={t('register.title')}>
      <ErrorMessage
        message={
          action.fieldError('/password') || action.fieldError('/email') ? undefined : action.message
        }
      />
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <TextField
          label={t('register.name')}
          autoComplete="name"
          required
          value={form.displayName}
          onValueChange={(displayName) => setForm({ ...form, displayName })}
          error={action.fieldError('/displayName')}
        />
        <TextField
          label={t('signin.email')}
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onValueChange={(email) => setForm({ ...form, email })}
          error={action.fieldError('/email')}
        />
        <TextField
          label={t('signin.password')}
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          hint={t('register.passwordHint')}
          value={form.password}
          onValueChange={(password) => setForm({ ...form, password })}
          error={action.fieldError('/password')}
        />
        <Select
          label={t('profile.language')}
          value={form.locale}
          options={[
            { value: 'pl', label: 'Polski' },
            { value: 'en', label: 'English' },
          ]}
          onValueChange={(value) => setForm({ ...form, locale: value as 'pl' | 'en' })}
        />
        <Button type="submit" variant="primary" loading={action.pending}>
          {t('register.submit')}
        </Button>
      </form>
      <Link className="text-sm" to="/signin">
        {t('register.haveAccount')}
      </Link>
    </AuthLayout>
  );
}

export function VerifyEmail() {
  const { t } = useI18n();
  const { api } = useSession();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [done, setDone] = useState(false);
  const action = useAction(async () => {
    await call(api.client.POST('/v1/auth/verify-email', { body: { token } }));
    setDone(true);
  });
  // The link is single-use: strict-mode double effects must not submit it twice.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void action.run();
  }, [action]);
  return (
    <AuthLayout title={t('verify.title')}>
      {done ? (
        <Alert tone="success" heading={t('verify.done')} />
      ) : action.error !== undefined ? (
        <ErrorMessage message={action.message} />
      ) : (
        <Spinner label={t('common.loading')} />
      )}
      <Link to="/signin">{t('signin.submit')}</Link>
    </AuthLayout>
  );
}

export function ForgotPassword() {
  const { t } = useI18n();
  const { api } = useSession();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const action = useAction(async () => {
    await call(api.client.POST('/v1/auth/password/forgot', { body: { email } }));
    setSent(true);
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void action.run();
  };
  return (
    <AuthLayout title={t('forgot.title')}>
      {sent ? (
        <Alert tone="success" heading={t('forgot.sent')} />
      ) : (
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <ErrorMessage message={action.fieldError('/email') ? undefined : action.message} />
          <TextField
            label={t('signin.email')}
            type="email"
            autoComplete="email"
            required
            value={email}
            onValueChange={setEmail}
            error={action.fieldError('/email')}
          />
          <Button type="submit" variant="primary" loading={action.pending}>
            {t('forgot.submit')}
          </Button>
        </form>
      )}
      <Link className="text-sm" to="/signin">
        {t('signin.submit')}
      </Link>
    </AuthLayout>
  );
}

export function ResetPassword() {
  const { t } = useI18n();
  const { api } = useSession();
  const [params] = useSearchParams();
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const action = useAction(async () => {
    await call(
      api.client.POST('/v1/auth/password/reset', {
        body: { token: params.get('token') ?? '', password },
      }),
    );
    setDone(true);
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void action.run();
  };
  return (
    <AuthLayout title={t('reset.title')}>
      {done ? (
        <Alert tone="success" heading={t('reset.done')} />
      ) : (
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <ErrorMessage message={action.fieldError('/password') ? undefined : action.message} />
          <TextField
            label={t('security.newPassword')}
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            hint={t('register.passwordHint')}
            value={password}
            onValueChange={setPassword}
            error={action.fieldError('/password')}
          />
          <Button type="submit" variant="primary" loading={action.pending}>
            {t('reset.submit')}
          </Button>
        </form>
      )}
      <Link className="text-sm" to="/signin">
        {t('signin.submit')}
      </Link>
    </AuthLayout>
  );
}
