import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { externalNavigation } from '../src/navigation';
import { describeUserAgent } from '../src/pages/Sessions';
import { FakeApi, json, problem, renderApp } from './support';

vi.mock('@simplewebauthn/browser', () => ({
  startAuthentication: vi.fn(),
  startRegistration: vi.fn(async () => ({
    id: 'new',
    rawId: 'new',
    type: 'public-key',
    response: {},
    clientExtensionResults: {},
  })),
}));

let fake: FakeApi;
beforeEach(() => {
  fake = new FakeApi();
});
afterEach(cleanup);

const noContent = () => new Response(null, { status: 204 });

describe('layout', () => {
  it('navigates between sections, moves focus to the title and signs out', async () => {
    renderApp(fake, '/');
    await screen.findByRole('heading', { name: 'Profile', level: 1 });
    const nav = screen.getByRole('navigation', { name: 'Account sections' });
    expect(within(nav).getByRole('link', { name: 'Profile' }).getAttribute('aria-current')).toBe(
      'page',
    );
    fake.on('GET /v1/me/audit', () => json({ items: [], nextCursor: null }));
    await userEvent.click(within(nav).getByRole('link', { name: 'Activity' }));
    const title = await screen.findByRole('heading', { name: 'Activity', level: 1 });
    await waitFor(() => expect(document.activeElement).toBe(title));
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByRole('heading', { name: 'Sign in to Nexus' });
    expect(fake.last('POST /v1/auth/logout')!.headers.get('x-csrf-token')).toBe('csrf-1');
  });

  it('uses the account language and redirects unknown paths', async () => {
    fake.me.locale = 'pl';
    renderApp(fake, '/nope');
    await screen.findByRole('heading', { name: 'Profil', level: 1 });
    expect(document.documentElement.lang).toBe('pl');
  });
});

describe('profile', () => {
  it('saves name and language', async () => {
    fake.on('PATCH /v1/me', async (request) => {
      Object.assign(fake.me, await request.json());
      return json(fake.me);
    });
    renderApp(fake, '/');
    const name = await screen.findByLabelText(/^Name/);
    await userEvent.clear(name);
    await userEvent.type(name, 'Grace Hopper');
    await userEvent.selectOptions(screen.getByLabelText(/Language/), 'pl');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Profil zapisany')).toBeTruthy();
    expect(fake.last('PATCH /v1/me')!.body).toEqual({ displayName: 'Grace Hopper', locale: 'pl' });
  });

  it('shows validation errors next to the field', async () => {
    fake.on('PATCH /v1/me', () =>
      problem('validation_failed', 422, {
        errors: [{ pointer: '/displayName', detail: 'Required' }],
      }),
    );
    renderApp(fake, '/');
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Required')).toBeTruthy();
  });

  it('resends the confirmation e-mail for unverified addresses', async () => {
    fake.me.emailVerified = false;
    let first = true;
    fake.on('POST /v1/me/email/resend-verification', () => {
      if (first) {
        first = false;
        return problem('rate_limited', 429);
      }
      return json({ status: 'verification_sent' }, 202);
    });
    renderApp(fake, '/');
    await userEvent.click(await screen.findByRole('button', { name: 'Resend confirmation' }));
    expect(await screen.findByText(/Too many requests/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Resend confirmation' }));
    expect(await screen.findByText('Confirmation e-mail sent')).toBeTruthy();
  });

  it('uploads and removes the profile picture', async () => {
    fake.on('PUT /v1/me/avatar', () => {
      fake.me.avatarFileId = '01890000-0000-7000-8000-00000000000a';
      return json({ avatarFileId: fake.me.avatarFileId });
    });
    fake.on('DELETE /v1/me/avatar', () => {
      fake.me.avatarFileId = null;
      return noContent();
    });
    renderApp(fake, '/');
    const input = await screen.findByLabelText('Upload picture', { selector: 'input' });
    await userEvent.upload(
      input,
      new File([new Uint8Array([1, 2, 3])], 'me.png', { type: 'image/png' }),
    );
    const remove = await screen.findByRole('button', { name: 'Remove picture' });
    expect(fake.last('PUT /v1/me/avatar')!.body).toBe('multipart');
    await userEvent.click(screen.getByRole('button', { name: 'Upload picture' }));
    await userEvent.click(remove);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Remove picture' })).toBeNull(),
    );
    fake.on('PUT /v1/me/avatar', () => problem('validation_failed', 422, { detail: 'Use JPEG' }));
    await userEvent.upload(input, new File([new Uint8Array([1])], 'x.tiff', { type: 'image/png' }));
    expect(await screen.findByText('Use JPEG')).toBeTruthy();
  });
});

describe('security', () => {
  it('changes the password or sets the first one', async () => {
    fake.on('POST /v1/me/password', () => noContent());
    renderApp(fake, '/security');
    await userEvent.type(await screen.findByLabelText(/Current password/), 'old password here');
    await userEvent.type(screen.getByLabelText(/New password/), 'new long passphrase');
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Password' })).getByRole('button', {
        name: 'Save',
      }),
    );
    expect(await screen.findByText(/Password changed/)).toBeTruthy();
    expect(fake.last('POST /v1/me/password')!.body).toEqual({
      currentPassword: 'old password here',
      newPassword: 'new long passphrase',
    });
    cleanup();
    fake.me.hasPassword = false;
    fake.on('POST /v1/me/password', () =>
      problem('validation_failed', 422, {
        errors: [{ pointer: '/newPassword', detail: 'Too short' }],
      }),
    );
    renderApp(fake, '/security');
    expect(screen.queryByLabelText(/Current password/)).toBeNull();
    await userEvent.click(await screen.findByRole('button', { name: 'Set a password' }));
    expect(await screen.findByText('Too short')).toBeTruthy();
  });

  it('enrols an authenticator, shows backup codes, regenerates and disables it', async () => {
    fake.on('POST /v1/me/mfa/totp/setup', () =>
      json(
        {
          otpauthUri: 'otpauth://totp/x',
          qrCodeDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
          secret: 'JBSWY3DP',
        },
        201,
      ),
    );
    let confirmAttempts = 0;
    fake.on('POST /v1/me/mfa/totp/confirm', () => {
      confirmAttempts += 1;
      if (confirmAttempts === 1) return problem('invalid_totp', 422);
      fake.me.mfa = { totp: true, passkeys: 0, backupCodesRemaining: 10 };
      return json({ backupCodes: ['aaaa-bbbb', 'cccc-dddd'] }, 201);
    });
    fake.on('POST /v1/me/mfa/backup-codes', () => json({ backupCodes: ['eeee-ffff'] }, 201));
    fake.on('DELETE /v1/me/mfa/totp', () => {
      fake.me.mfa = { totp: false, passkeys: 0, backupCodesRemaining: 0 };
      return noContent();
    });
    fake.on('GET /v1/me/passkeys', () => json({ items: [] }));
    fake.on('GET /v1/me/identities', () => json({ items: [] }));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(async () => undefined) },
      configurable: true,
    });
    renderApp(fake, '/security');
    await userEvent.click(await screen.findByRole('button', { name: 'Set up authenticator' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('JBSWY3DP')).toBeTruthy();
    await userEvent.type(within(dialog).getByLabelText(/Code/), '123456');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Verify' }));
    expect(await within(dialog).findByText(/Check the time on your phone/)).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('aaaa-bbbb')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('aaaa-bbbb\ncccc-dddd');
    expect(screen.getByText('10 unused backup codes')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Generate new codes' }));
    expect(await screen.findByText('eeee-ffff')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    await screen.findByRole('button', { name: 'Set up authenticator' });
  });

  it('closes the authenticator dialog and reports step-up requirements', async () => {
    fake.on('POST /v1/me/mfa/totp/setup', () =>
      json({ otpauthUri: 'x', qrCodeDataUrl: 'data:,', secret: 'S' }, 201),
    );
    renderApp(fake, '/security');
    await userEvent.click(await screen.findByRole('button', { name: 'Set up authenticator' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Close' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fake.on('POST /v1/me/mfa/totp/setup', () => problem('step_up_required', 403));
    await userEvent.click(screen.getByRole('button', { name: 'Set up authenticator' }));
    expect(await screen.findByText(/Sign in again with your second factor/)).toBeTruthy();
  });

  it('adds, renames and removes passkeys', async () => {
    const items: {
      id: string;
      name: string;
      transports: string[];
      backupEligible: boolean;
      backupState: boolean;
      createdAt: string;
      lastUsedAt: string | null;
    }[] = [
      {
        id: 'p1',
        name: 'Laptop',
        transports: ['internal'],
        backupEligible: true,
        backupState: true,
        createdAt: '2026-09-01T10:00:00Z',
        lastUsedAt: null,
      },
    ];
    fake.on('GET /v1/me/passkeys', () => json({ items }));
    fake.on('GET /v1/me/identities', () => json({ items: [] }));
    fake.on('POST /v1/me/passkeys/options', () =>
      json({ handle: 'handle-123456', options: { challenge: 'c' } }, 201),
    );
    fake.on('POST /v1/me/passkeys', async (request) => {
      const body = (await request.json()) as { name: string };
      items.push({
        ...items[0]!,
        id: 'p2',
        name: body.name,
        backupState: false,
        lastUsedAt: '2026-09-02T10:00:00Z',
      });
      return json(items.at(-1), 201);
    });
    fake.on('PATCH /v1/me/passkeys/{id}', async (request) => {
      items[0]!.name = ((await request.json()) as { name: string }).name;
      return noContent();
    });
    fake.on('DELETE /v1/me/passkeys/{id}', (_r, url) => {
      if (url.pathname.endsWith('p1')) return problem('step_up_required', 403);
      items.splice(1, 1);
      return noContent();
    });
    renderApp(fake, '/security');
    expect(await screen.findByText('Laptop')).toBeTruthy();
    expect(screen.getByText('Synced')).toBeTruthy();
    expect(screen.getByText('Last used Never')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Add a passkey' }));
    let dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Passkey name/), 'Phone');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Phone')).toBeTruthy();

    await userEvent.click(screen.getAllByRole('button', { name: 'Rename' })[0]!);
    dialog = await screen.findByRole('dialog');
    const field = within(dialog).getByLabelText(/Passkey name/);
    await userEvent.clear(field);
    await userEvent.type(field, 'Work laptop');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Work laptop')).toBeTruthy();

    const removes = screen.getAllByRole('button', { name: 'Remove' });
    await userEvent.click(removes[0]!);
    expect(await screen.findByText(/Sign in again with your second factor/)).toBeTruthy();
    await userEvent.click(removes[1]!);
    await waitFor(() => expect(screen.queryByText('Phone')).toBeNull());
  });

  it('closes passkey dialogs without changes', async () => {
    fake.on('GET /v1/me/passkeys', () =>
      json({
        items: [
          {
            id: 'p1',
            name: 'Key',
            transports: [],
            backupEligible: false,
            backupState: false,
            createdAt: '2026-09-01T10:00:00Z',
            lastUsedAt: null,
          },
        ],
      }),
    );
    fake.on('GET /v1/me/identities', () => json({ items: [] }));
    renderApp(fake, '/security');
    await userEvent.click(await screen.findByRole('button', { name: 'Rename' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Close' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add a passkey' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Close' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('lists, links and unlinks sign-in providers', async () => {
    const assign = vi.spyOn(externalNavigation, 'assign').mockImplementation(() => undefined);
    fake.on('GET /v1/me/passkeys', () => json({ items: [] }));
    fake.on('GET /v1/auth/providers', () => json({ providers: ['google', 'github'] }));
    let links = [
      {
        id: 'i1',
        provider: 'github',
        email: null as string | null,
        createdAt: '2026-09-01T10:00:00Z',
      },
    ];
    fake.on('GET /v1/me/identities', () => json({ items: links }));
    fake.on('POST /v1/me/identities/{provider}/link', () =>
      json({ redirectUrl: 'https://accounts.google.test/auth' }, 201),
    );
    fake.on('DELETE /v1/me/identities/{id}', () => {
      links = [];
      return noContent();
    });
    renderApp(fake, '/security?linked=github');
    expect(await screen.findByText('GitHub linked')).toBeTruthy();
    expect(await screen.findByText('No passkeys yet')).toBeTruthy();
    await userEvent.click(await screen.findByRole('button', { name: 'Link Google' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://accounts.google.test/auth'));
    const region = screen.getByRole('region', { name: 'Linked sign-in providers' });
    await userEvent.click(within(region).getByRole('button', { name: 'Remove' }));
    expect(await within(region).findByText('No linked providers')).toBeTruthy();
    assign.mockRestore();
  });

  it('retries sections that failed to load', async () => {
    let fail = true;
    fake.on('GET /v1/me/passkeys', () =>
      fail
        ? problem('internal_error', 500, { detail: 'Database unavailable' })
        : json({ items: [] }),
    );
    fake.on('GET /v1/me/identities', () => json({ items: [] }));
    renderApp(fake, '/security');
    expect(await screen.findByText('Database unavailable')).toBeTruthy();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No passkeys yet')).toBeTruthy();
  });
});

describe('sessions and devices', () => {
  it('lists sessions and devices, signs out one or all others and removes a device', async () => {
    let sessions = [
      {
        id: 's1',
        current: true,
        clientId: 'nexus-portal',
        amr: ['pwd'],
        ip: '10.0.0.1',
        userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0',
        device: null,
        createdAt: '2026-09-01T10:00:00Z',
        lastUsedAt: '2026-09-02T10:00:00Z',
      },
      {
        id: 's2',
        current: false,
        clientId: 'nexus-browser',
        amr: ['pwd'],
        ip: null,
        userAgent: null,
        device: { name: 'Work PC', platform: 'windows' },
        createdAt: '2026-09-01T10:00:00Z',
        lastUsedAt: '2026-09-02T10:00:00Z',
      },
      {
        id: 's3',
        current: false,
        clientId: 'nexus-portal',
        amr: ['pwd'],
        ip: '10.0.0.3',
        userAgent: 'Firefox/130.0',
        device: null,
        createdAt: '2026-09-01T10:00:00Z',
        lastUsedAt: '2026-09-02T10:00:00Z',
      },
    ];
    let devices = [
      {
        id: 'd1',
        name: 'Work PC',
        platform: 'windows',
        clientVersion: '154.0',
        lastSeenAt: '2026-09-02T10:00:00Z',
        createdAt: '2026-09-01T10:00:00Z',
      },
    ];
    fake.on('GET /v1/me/sessions', () => json({ items: sessions }));
    fake.on('GET /v1/me/devices', () => json({ items: devices }));
    fake.on('DELETE /v1/me/sessions/{id}', (_r, url) => {
      sessions = sessions.filter((s) => !url.pathname.endsWith(s.id));
      return noContent();
    });
    fake.on('DELETE /v1/me/sessions', () => {
      const revoked = sessions.length - 1;
      sessions = sessions.filter((s) => s.current);
      return json({ revoked });
    });
    fake.on('DELETE /v1/me/devices/{id}', () => {
      devices = [];
      return noContent();
    });
    renderApp(fake, '/sessions');
    expect(await screen.findByText('This session')).toBeTruthy();
    expect(screen.getByText('Chrome/140.0 · Linux')).toBeTruthy();
    await userEvent.click(screen.getAllByRole('button', { name: 'Sign out' }).at(-1)!);
    await waitFor(() => expect(screen.queryByText('Firefox/130.0')).toBeNull());
    await userEvent.click(screen.getByRole('button', { name: 'Sign out other sessions' }));
    expect(await screen.findByText('1 sessions signed out')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(await screen.findByText('No devices')).toBeTruthy();
  });

  it('describes user agents', () => {
    expect(describeUserAgent(null)).toBe('—');
    expect(
      describeUserAgent('Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36 Edg/140.0'),
    ).toBe('Edge/140.0 · Windows');
    expect(
      describeUserAgent('Mozilla/5.0 (Macintosh; Mac OS X 14_0) Version/18.0 Safari/605.1'),
    ).toBe('Safari · Mac OS X');
    expect(describeUserAgent('NexusOne/154.0 (Linux)')).toBe('Nexus One/154.0 · Linux');
    expect(describeUserAgent('curl/8.0')).toBe('curl/8.0');
  });
});
