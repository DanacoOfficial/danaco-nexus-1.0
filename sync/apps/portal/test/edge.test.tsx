import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '../src/api/client';
import { I18nProvider } from '../src/i18n';
import { SessionProvider, useMe, useSession } from '../src/session';
import { FakeApi, json, problem, renderApp } from './support';

const webauthn = vi.hoisted(() => ({
  startAuthentication: vi.fn(),
  startRegistration: vi.fn(),
}));
vi.mock('@simplewebauthn/browser', () => webauthn);

let fake: FakeApi;
beforeEach(() => {
  fake = new FakeApi();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('session edge cases', () => {
  it('stays signed out when the session cookie exists but refresh fails', async () => {
    fake.on('POST /v1/auth/refresh', () => problem('session_revoked', 401));
    renderApp(fake, '/');
    await screen.findByRole('heading', { name: 'Sign in to Nexus' });
  });

  it('ignores results that arrive after the provider unmounted', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    fake.on('GET /v1/me', async () => {
      await gate;
      return json(fake.me);
    });
    const view = renderApp(fake, '/');
    await waitFor(() => expect(fake.requests.some((r) => r.path === '/v1/me')).toBe(true));
    view.unmount();
    release();
    await new Promise((resolve) => setTimeout(resolve, 20));
    cleanup();
    fake.signedIn = false;
    let releaseSession!: () => void;
    const sessionGate = new Promise<void>((resolve) => (releaseSession = resolve));
    fake.on('GET /v1/auth/session', async () => {
      await sessionGate;
      return json({ signedIn: false });
    });
    renderApp(fake, '/').unmount();
    releaseSession();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

  it('refuses the session hooks outside their provider or without a session', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Outside() {
      useSession();
      return null;
    }
    expect(() => render(<Outside />)).toThrow('useSession outside SessionProvider');
    function Anonymous() {
      useMe();
      return null;
    }
    const api = createApi({ baseUrl: 'http://portal.test', fetch: fake.fetch as typeof fetch });
    expect(() =>
      render(
        <SessionProvider api={api}>
          <I18nProvider locale="en">
            <Anonymous />
          </I18nProvider>
        </SessionProvider>,
      ),
    ).toThrow('useMe without an authenticated session');
  });

  it('uses the global fetch by default', async () => {
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ providers: ['google'] }));
    const api = createApi({ baseUrl: 'http://portal.test' });
    const result = await api.client.GET('/v1/auth/providers');
    expect(result.data).toEqual({ providers: ['google'] });
    expect(spy).toHaveBeenCalled();
  });
});

describe('failures outside the API', () => {
  it('shows a generic message when the passkey prompt is canceled', async () => {
    fake.signedIn = false;
    fake.on('POST /v1/auth/passkeys/options', () =>
      json({ handle: 'handle-123456', options: { challenge: 'c' } }),
    );
    webauthn.startAuthentication.mockRejectedValueOnce(
      new DOMException('The operation was aborted', 'NotAllowedError'),
    );
    renderApp(fake, '/signin');
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in with a passkey' }));
    expect(
      await screen.findByText('Something went wrong', {
        selector: '.nx-alert__body, .nx-alert__body *',
      }),
    ).toBeTruthy();
  });
});

describe('view edge cases', () => {
  it('names unknown identity providers by their identifier', async () => {
    fake.on('GET /v1/me/passkeys', () => json({ items: [] }));
    fake.on('GET /v1/me/identities', () =>
      json({
        items: [
          { id: 'i1', provider: 'saml:org', email: 'a@b.test', createdAt: '2026-09-01T10:00:00Z' },
        ],
      }),
    );
    renderApp(fake, '/security?linked=saml:org');
    expect(await screen.findByText('saml:org linked')).toBeTruthy();
    expect(await screen.findByText('saml:org')).toBeTruthy();
  });

  it('ignores an empty file selection for the profile picture', async () => {
    renderApp(fake, '/');
    const input = (await screen.findByLabelText('Upload picture', {
      selector: 'input',
    })) as HTMLInputElement;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    expect(fake.requests.some((r) => r.path === '/v1/me/avatar')).toBe(false);
  });

  it('resets a password from a link without a token and shows field errors', async () => {
    fake.signedIn = false;
    fake.on('POST /v1/auth/password/reset', () =>
      problem('validation_failed', 422, {
        errors: [{ pointer: '/password', detail: 'Too short' }],
      }),
    );
    renderApp(fake, '/reset-password');
    await userEvent.click(await screen.findByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Too short')).toBeTruthy();
    expect(fake.last('POST /v1/auth/password/reset')!.body).toEqual({ token: '', password: '' });
  });
});
