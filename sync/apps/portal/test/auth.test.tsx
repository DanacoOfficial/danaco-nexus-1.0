import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { documentNavigation } from '../src/App';
import { FakeApi, json, problem, renderApp } from './support';

vi.mock('@simplewebauthn/browser', () => ({
  startAuthentication: vi.fn(async () => ({
    id: 'cred',
    rawId: 'cred',
    type: 'public-key',
    response: {},
    clientExtensionResults: {},
  })),
  startRegistration: vi.fn(async () => ({
    id: 'cred',
    rawId: 'cred',
    type: 'public-key',
    response: {},
    clientExtensionResults: {},
  })),
}));

const AUTHENTICATED = {
  status: 'authenticated',
  accessToken: 'access-2',
  expiresIn: 900,
  csrfToken: 'csrf-2',
  accountId: 'x',
};

let fake: FakeApi;
beforeEach(() => {
  fake = new FakeApi();
  fake.signedIn = false;
});
afterEach(cleanup);

describe('sign-in', () => {
  it('redirects anonymous visitors to sign-in and returns them after a password login', async () => {
    fake.on('POST /v1/auth/login', () => json(AUTHENTICATED));
    const { router } = renderApp(fake, '/security');
    await screen.findByRole('heading', { name: 'Sign in to Nexus' });
    expect(router.state.location.search).toBe('?next=%2Fsecurity');
    await userEvent.type(screen.getByLabelText(/E-mail/), 'ada@example.test');
    await userEvent.type(screen.getByLabelText(/Password/), 'correct horse battery staple');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await screen.findByRole('heading', { name: 'Security', level: 1 });
    expect(fake.last('POST /v1/auth/login')!.body).toEqual({
      email: 'ada@example.test',
      password: 'correct horse battery staple',
    });
    expect(fake.last('GET /v1/me')!.headers.get('authorization')).toBe('Bearer access-2');
  });

  it('hands the browser sign-in back to the Account API after logging in', async () => {
    const replace = vi.spyOn(documentNavigation, 'replace').mockImplementation(() => {});
    try {
      fake.on('POST /v1/auth/login', () => json(AUTHENTICATED));
      const next = '/oauth2/authorize?client_id=nexus-browser&state=s';
      renderApp(fake, `/signin?next=${encodeURIComponent(next)}`);
      await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
      await waitFor(() => expect(replace).toHaveBeenCalledWith(next));
      expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeTruthy();
    } finally {
      replace.mockRestore();
    }
  });

  it('shows translated problems and redirect errors', async () => {
    fake.on('POST /v1/auth/login', () => problem('invalid_credentials', 401));
    renderApp(fake, '/signin?error=external_login_canceled');
    expect(await screen.findByText('Sign-in was canceled.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('E-mail or password is incorrect.')).toBeTruthy();
  });

  it('offers configured providers and organisation SSO for the typed domain', async () => {
    fake.on('GET /v1/auth/providers', () => json({ providers: ['google', 'custom'] }));
    fake.on('GET /v1/auth/sso/discover', (_r, url) =>
      json(
        url.searchParams.get('email')?.endsWith('@corp.test')
          ? {
              sso: true,
              organizationId: 'o',
              name: 'Corp',
              protocol: 'saml',
              startUrl: 'http://portal.test/v1/auth/sso/o/start',
            }
          : { sso: false },
      ),
    );
    renderApp(fake, '/signin?next=/privacy');
    const google = await screen.findByRole('link', { name: 'Continue with Google' });
    expect(google.getAttribute('href')).toBe('/v1/auth/oidc/google/authorize?next=%2Fprivacy');
    expect(screen.getByRole('link', { name: 'Continue with custom' })).toBeTruthy();
    const email = screen.getByLabelText(/E-mail/);
    await userEvent.type(email, 'bob@corp.test');
    await userEvent.tab();
    const sso = await screen.findByRole('link', { name: 'Continue with Corp' });
    expect(sso.getAttribute('href')).toBe('http://portal.test/v1/auth/sso/o/start?next=%2Fprivacy');
    await userEvent.clear(email);
    await userEvent.type(email, 'bob@home.test');
    await userEvent.tab();
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Continue with Corp' })).toBeNull(),
    );
    await userEvent.clear(email);
    await userEvent.type(email, 'nobody');
    await userEvent.tab();
    fake.on('GET /v1/auth/sso/discover', () => problem('rate_limited', 429));
    await userEvent.clear(email);
    await userEvent.type(email, 'x@corp.test');
    await userEvent.tab();
    expect(screen.queryByRole('link', { name: 'Continue with Corp' })).toBeNull();
  });

  it('signs in with a passkey', async () => {
    fake.on('POST /v1/auth/passkeys/options', () =>
      json({ handle: 'handle-123456', options: { challenge: 'abc' } }),
    );
    fake.on('POST /v1/auth/passkeys/verify', () => json(AUTHENTICATED));
    renderApp(fake, '/signin');
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in with a passkey' }));
    await screen.findByRole('heading', { name: 'Profile', level: 1 });
    expect(fake.last('POST /v1/auth/passkeys/verify')!.body).toMatchObject({
      handle: 'handle-123456',
      response: { id: 'cred' },
    });
  });

  it('continues to the second step and completes it with an authenticator code or backup code', async () => {
    fake.on('POST /v1/auth/login', () =>
      json({
        status: 'mfa_required',
        challengeId: 'challenge-1',
        methods: ['totp', 'backup_code', 'passkey'],
      }),
    );
    let attempts = 0;
    fake.on('POST /v1/auth/mfa/verify', () =>
      ++attempts === 1 ? problem('invalid_mfa_code', 401) : json(AUTHENTICATED),
    );
    const { router } = renderApp(fake, '/signin?next=/sessions');
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
    await screen.findByRole('heading', { name: 'Two-step verification' });
    expect(router.state.location.search).toContain('challenge=challenge-1');
    await userEvent.type(screen.getByLabelText(/Code from your authenticator app/), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('That code is not valid.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Use a backup code' }));
    await userEvent.click(screen.getByRole('button', { name: 'Use the authenticator app' }));
    await userEvent.click(screen.getByRole('button', { name: 'Use a backup code' }));
    await userEvent.type(screen.getByLabelText(/Backup code/), ' abcd-efgh ');
    await userEvent.click(screen.getByRole('button', { name: 'Verify' }));
    await screen.findByRole('heading', { name: 'Sessions and devices', level: 1 });
    expect(fake.last('POST /v1/auth/mfa/verify')!.body).toEqual({
      challengeId: 'challenge-1',
      method: 'backup_code',
      code: 'abcd-efgh',
    });
  });

  it('completes the second step with a passkey and rejects a missing challenge', async () => {
    fake.on('POST /v1/auth/mfa/passkey/options', () =>
      json({ handle: 'handle-123456', options: { challenge: 'abc' } }),
    );
    fake.on('POST /v1/auth/mfa/passkey/verify', () => json(AUTHENTICATED));
    renderApp(fake, '/signin/mfa?challenge=challenge-2&methods=passkey');
    expect(screen.queryByRole('button', { name: 'Verify' })).toBeNull();
    await userEvent.click(await screen.findByRole('button', { name: 'Use a passkey' }));
    await screen.findByRole('heading', { name: 'Profile', level: 1 });
    cleanup();
    fake.signedIn = false;
    renderApp(fake, '/signin/mfa');
    await screen.findByRole('heading', { name: 'Sign in to Nexus' });
  });

  it('offers only the backup code when no authenticator is enrolled', async () => {
    renderApp(fake, '/signin/mfa?challenge=c&methods=backup_code');
    expect(await screen.findByLabelText(/Backup code/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Use the authenticator app' })).toBeNull();
  });
});

describe('account recovery', () => {
  it('registers, showing field errors first', async () => {
    let first = true;
    fake.on('POST /v1/auth/register', () => {
      if (first) {
        first = false;
        return problem('validation_failed', 422, {
          errors: [{ pointer: '/password', detail: 'Too short' }],
        });
      }
      return json({ status: 'verification_sent' }, 202);
    });
    renderApp(fake, '/register');
    await userEvent.type(await screen.findByLabelText(/Name/), 'Ada');
    await userEvent.type(screen.getByLabelText(/E-mail/), 'ada@example.test');
    await userEvent.type(screen.getByLabelText(/^Password/), 'short');
    await userEvent.selectOptions(screen.getByLabelText(/Language/), 'pl');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Too short')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText(/We sent a link to ada@example.test/)).toBeTruthy();
    expect(fake.last('POST /v1/auth/register')!.body).toMatchObject({
      locale: 'pl',
      displayName: 'Ada',
    });
  });

  it('shows a general error on the registration form', async () => {
    fake.on('POST /v1/auth/register', () => problem('rate_limited', 429));
    renderApp(fake, '/register');
    await userEvent.click(await screen.findByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Too many requests. Wait a moment and try again.')).toBeTruthy();
  });

  it('confirms an e-mail link once and reports invalid links', async () => {
    fake.on('POST /v1/auth/verify-email', () => json({ status: 'verified' }));
    renderApp(fake, '/verify-email?token=t'.padEnd(40, 'x'));
    expect(await screen.findByText('E-mail confirmed. You can sign in now.')).toBeTruthy();
    expect(fake.requests.filter((r) => r.path === '/v1/auth/verify-email')).toHaveLength(1);
    cleanup();
    fake.on('POST /v1/auth/verify-email', () => problem('invalid_token', 401));
    renderApp(fake, '/verify-email');
    expect(await screen.findByText('This link is invalid or has expired.')).toBeTruthy();
  });

  it('requests a reset link and sets a new password', async () => {
    fake.on('POST /v1/auth/password/forgot', () =>
      json({ status: 'reset_sent_if_registered' }, 202),
    );
    renderApp(fake, '/forgot-password');
    await userEvent.type(await screen.findByLabelText(/E-mail/), 'ada@example.test');
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByText(/a reset link is on its way/)).toBeTruthy();
    cleanup();
    let first = true;
    fake.on('POST /v1/auth/password/reset', () => {
      if (first) {
        first = false;
        return problem('invalid_token', 401);
      }
      return json({ status: 'password_reset' });
    });
    renderApp(fake, '/reset-password?token=abc');
    await userEvent.type(await screen.findByLabelText(/New password/), 'another long passphrase');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('This link is invalid or has expired.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText(/Password changed/)).toBeTruthy();
    expect(fake.last('POST /v1/auth/password/reset')!.body).toEqual({
      token: 'abc',
      password: 'another long passphrase',
    });
  });

  it('shows field errors on the forgot-password form', async () => {
    fake.on('POST /v1/auth/password/forgot', () =>
      problem('validation_failed', 422, {
        errors: [{ pointer: '/email', detail: 'Invalid email' }],
      }),
    );
    renderApp(fake, '/forgot-password');
    await userEvent.click(await screen.findByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByText('Invalid email')).toBeTruthy();
  });

  it('sends signed-in visitors away from signed-out pages', async () => {
    fake.signedIn = true;
    renderApp(fake, '/register');
    await screen.findByRole('heading', { name: 'Profile', level: 1 });
  });

  it('falls back to sign-in when the API is unreachable', async () => {
    fake.on('GET /v1/auth/session', () => {
      throw new TypeError('offline');
    });
    renderApp(fake, '/');
    await screen.findByRole('heading', { name: 'Sign in to Nexus' });
  });

  it('treats a failed profile load after refresh as signed out', async () => {
    fake.signedIn = true;
    fake.on('GET /v1/me', () => problem('session_revoked', 401));
    renderApp(fake, '/');
    await screen.findByRole('heading', { name: 'Sign in to Nexus' });
  });
});
