import { Secret, TOTP } from 'otpauth';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LOCKOUT_MS, MAX_FAILED_LOGINS } from '../../src/auth/auth.service';
import { ACCESS_TOKEN_TTL_SECONDS } from '../../src/tokens/tokens.service';
import { VirtualAuthenticator } from '../support/authenticator';
import { ORIGIN, PortalClient, startApp, uniqueEmail, type TestApp } from '../support/app';

let t: TestApp;
const PASSWORD = 'correct horse battery staple';

beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.close();
});

async function registerVerified(
  email = uniqueEmail(),
  name = 'Ada Lovelace',
): Promise<{ email: string; client: PortalClient }> {
  const client = new PortalClient(t.app);
  expect(
    (
      await client.request('POST', '/v1/auth/register', {
        email,
        password: PASSWORD,
        displayName: name,
        locale: 'pl',
      })
    ).status,
  ).toBe(202);
  expect(
    (await client.request('POST', '/v1/auth/verify-email', { token: t.mailbox.token(email) }))
      .status,
  ).toBe(200);
  return { email, client };
}

async function signedIn(): Promise<{ email: string; client: PortalClient; accountId: string }> {
  const { email, client } = await registerVerified();
  const login = await client.request('POST', '/v1/auth/login', { email, password: PASSWORD });
  expect(login.json.status).toBe('authenticated');
  return { email, client, accountId: login.json.accountId };
}

const totpFor = (secret: string) =>
  new TOTP({ algorithm: 'SHA1', digits: 6, period: 30, secret: Secret.fromBase32(secret) });

describe('registration and e-mail verification', () => {
  it('registers, sends a localised verification e-mail and verifies once', async () => {
    const email = uniqueEmail();
    const client = new PortalClient(t.app);
    const res = await client.request('POST', '/v1/auth/register', {
      email: email.toUpperCase(),
      password: PASSWORD,
      displayName: 'Maria',
      locale: 'pl',
    });
    expect(res).toMatchObject({ status: 202, json: { status: 'verification_sent' } });
    const mail = t.mailbox.last(email);
    expect(mail.subject).toBe('Potwierdź adres e-mail konta Nexus');
    expect(mail.text).toContain(`${ORIGIN}/verify-email?token=`);
    const token = t.mailbox.token(email);
    expect((await client.request('POST', '/v1/auth/verify-email', { token })).status).toBe(200);
    expect((await client.request('POST', '/v1/auth/verify-email', { token })).json).toMatchObject({
      status: 401,
      code: 'invalid_token',
    });
  });

  it('does not reveal existing addresses and sends no second account', async () => {
    const { email } = await registerVerified();
    const before = t.mailbox.messages.length;
    const res = await new PortalClient(t.app).request('POST', '/v1/auth/register', {
      email,
      password: PASSWORD,
      displayName: 'Other',
      locale: 'en',
    });
    expect(res).toMatchObject({ status: 202, json: { status: 'verification_sent' } });
    expect(t.mailbox.messages.length).toBe(before);
  });

  it('rejects weak and contextual passwords with field pointers', async () => {
    const client = new PortalClient(t.app);
    const short = await client.request('POST', '/v1/auth/register', {
      email: uniqueEmail(),
      password: 'short',
      displayName: 'A',
    });
    expect(short.status).toBe(422);
    expect(short.json.errors[0].pointer).toBe('/password');
    const email = uniqueEmail('grace.hopper');
    const contextual = await client.request('POST', '/v1/auth/register', {
      email,
      password: `${email.split('@')[0]}!2026`,
      displayName: 'Grace',
    });
    expect(contextual.json.errors).toEqual([
      { pointer: '/password', detail: 'Password must not contain your e-mail address' },
    ]);
    const named = await client.request('POST', '/v1/auth/register', {
      email: uniqueEmail(),
      password: 'lovelace-and-babbage',
      displayName: 'Ada Lovelace',
    });
    expect(named.json.errors[0].detail).toBe('Password must not contain your name');
    const repetitive = await client.request('POST', '/v1/auth/register', {
      email: uniqueEmail(),
      password: 'aaaaaaaabbbbbbbb',
      displayName: 'X',
    });
    expect(repetitive.json.errors[0].detail).toBe('Password is too repetitive');
  });

  it('resends verification only for unverified accounts', async () => {
    const email = uniqueEmail();
    const client = new PortalClient(t.app);
    await client.request('POST', '/v1/auth/register', {
      email,
      password: PASSWORD,
      displayName: 'Unverified',
    });
    await client.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    const first = t.mailbox.token(email);
    expect((await client.request('POST', '/v1/me/email/resend-verification')).status).toBe(202);
    expect(t.mailbox.token(email)).not.toBe(first);
    await client.request('POST', '/v1/auth/verify-email', { token: t.mailbox.token(email) });
    expect((await client.request('POST', '/v1/me/email/resend-verification')).json.code).toBe(
      'email_already_verified',
    );
  });
});

describe('password sign-in, lockout and sessions', () => {
  it('signs in, sets secure cookies and returns an access token for the profile', async () => {
    const { email, client } = await registerVerified();
    const res = await client.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({
      status: 'authenticated',
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    });
    const cookies = [res.headers['set-cookie']].flat().join('\n');
    expect(cookies).toMatch(
      /__Host-nx_rt=[^;]+; Max-Age=\d+; Path=\/; HttpOnly; Secure; SameSite=Strict/,
    );
    expect(cookies).toMatch(/__Host-nx_csrf=[^;]+; Max-Age=\d+; Path=\/; Secure; SameSite=Strict/);
    const me = await client.request('GET', '/v1/me');
    expect(me.json).toMatchObject({
      email,
      emailVerified: true,
      displayName: 'Ada Lovelace',
      locale: 'pl',
      hasPassword: true,
      plan: 'free',
      mfa: { totp: false, passkeys: 0 },
    });
  });

  it('answers wrong password and unknown e-mail identically', async () => {
    const { email } = await registerVerified();
    const wrong = await new PortalClient(t.app).request('POST', '/v1/auth/login', {
      email,
      password: 'wrong password!!',
    });
    const unknown = await new PortalClient(t.app).request('POST', '/v1/auth/login', {
      email: uniqueEmail(),
      password: 'wrong password!!',
    });
    expect(wrong.json).toEqual({ ...unknown.json, instance: '/v1/auth/login' });
    expect(wrong.json.code).toBe('invalid_credentials');
  });

  it(`locks the account after ${MAX_FAILED_LOGINS} failures and unlocks after the lockout`, async () => {
    const { email } = await registerVerified();
    const client = new PortalClient(t.app);
    for (let i = 0; i < MAX_FAILED_LOGINS; i += 1)
      await client.request('POST', '/v1/auth/login', { email, password: 'nope nope nope' });
    const locked = await client.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    expect(locked).toMatchObject({ status: 423, json: { code: 'account_locked' } });
    t.clock.advance(LOCKOUT_MS + 1000);
    const after = await client.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    expect(after.json.status).toBe('authenticated');
    const audit = await client.request('GET', '/v1/me/audit?limit=100');
    expect(audit.json.items.map((e: { type: string }) => e.type)).toEqual(
      expect.arrayContaining(['login_failed', 'account_locked', 'login_succeeded']),
    );
  });

  it('rotates the refresh cookie with CSRF protection and detects reuse', async () => {
    const { client } = await signedIn();
    const noCsrf = await client.request('POST', '/v1/auth/refresh', undefined, {
      'x-csrf-token': 'forged',
    });
    expect(noCsrf).toMatchObject({ status: 403, json: { code: 'csrf_failed' } });
    const stolenRefresh = client.cookies.get('__Host-nx_rt')!;
    const stolenCsrf = client.csrf!;
    const rotated = await client.request('POST', '/v1/auth/refresh');
    expect(rotated.json.status).toBe('authenticated');
    expect(client.cookies.get('__Host-nx_rt')).not.toBe(stolenRefresh);
    expect((await client.request('GET', '/v1/me')).status).toBe(200);
    // The attacker replays the old refresh token: the whole session is revoked.
    const attacker = new PortalClient(t.app);
    attacker.cookies.set('__Host-nx_rt', stolenRefresh);
    attacker.csrf = stolenCsrf;
    expect((await attacker.request('POST', '/v1/auth/refresh')).json.code).toBe('invalid_grant');
    expect(attacker.cookies.has('__Host-nx_rt')).toBe(false);
    expect((await client.request('GET', '/v1/me')).json.code).toBe('session_revoked');
    expect((await client.request('POST', '/v1/auth/refresh')).json.code).toBe('invalid_grant');
  });

  it('exposes the CSRF token of the current session after a reload', async () => {
    const { client } = await signedIn();
    const csrf = client.csrf;
    client.csrf = undefined;
    const session = await client.request('GET', '/v1/auth/session');
    expect(session.json).toEqual({ signedIn: true, csrfToken: csrf });
    expect((await new PortalClient(t.app).request('GET', '/v1/auth/session')).json).toEqual({
      signedIn: false,
    });
  });

  it('logs out and rejects the session afterwards', async () => {
    const { client } = await signedIn();
    expect((await client.request('POST', '/v1/auth/logout')).status).toBe(204);
    expect(client.cookies.has('__Host-nx_rt')).toBe(false);
    expect((await client.request('GET', '/v1/me')).json.code).toBe('session_revoked');
    expect((await client.request('POST', '/v1/auth/logout')).json.code).toBe('no_session');
  });

  it('expires idle sessions', async () => {
    const { client } = await signedIn();
    t.clock.advance(31 * 24 * 60 * 60 * 1000);
    expect((await client.request('POST', '/v1/auth/refresh')).json).toMatchObject({
      code: 'invalid_grant',
      detail: 'Session expired',
    });
  });

  it('lists sessions and revokes other sessions', async () => {
    const { email, client } = await signedIn();
    const other = new PortalClient(t.app);
    await other.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    const list = await client.request('GET', '/v1/me/sessions');
    expect(list.json.items).toHaveLength(2);
    expect(list.json.items.filter((s: { current: boolean }) => s.current)).toHaveLength(1);
    const otherId = list.json.items.find((s: { current: boolean }) => !s.current).id;
    expect((await client.request('DELETE', `/v1/me/sessions/${otherId}`)).status).toBe(204);
    expect((await other.request('GET', '/v1/me')).json.code).toBe('session_revoked');
    expect((await client.request('DELETE', `/v1/me/sessions/${otherId}`)).status).toBe(204);
    expect(
      (await client.request('DELETE', '/v1/me/sessions/00000000-0000-7000-8000-000000000000'))
        .status,
    ).toBe(404);
    await new PortalClient(t.app).request('POST', '/v1/auth/login', { email, password: PASSWORD });
    expect((await client.request('DELETE', '/v1/me/sessions')).json).toEqual({ revoked: 1 });
    expect((await client.request('GET', '/v1/me/devices')).json).toEqual({ items: [] });
    expect(
      (await client.request('DELETE', '/v1/me/devices/00000000-0000-7000-8000-000000000000'))
        .status,
    ).toBe(404);
  });

  it('updates the profile', async () => {
    const { client } = await signedIn();
    expect(
      (await client.request('PATCH', '/v1/me', { displayName: 'Ada King', locale: 'en' })).json,
    ).toMatchObject({ displayName: 'Ada King', locale: 'en' });
    expect((await client.request('PATCH', '/v1/me', { locale: 'de' })).status).toBe(422);
  });
});

describe('password reset and change', () => {
  it('resets the password from the e-mail link and signs out all sessions', async () => {
    const { email, client } = await signedIn();
    const anonymous = new PortalClient(t.app);
    expect((await anonymous.request('POST', '/v1/auth/password/forgot', { email })).status).toBe(
      202,
    );
    expect(
      (await anonymous.request('POST', '/v1/auth/password/forgot', { email: uniqueEmail() }))
        .status,
    ).toBe(202);
    const token = t.mailbox.token(email);
    expect(t.mailbox.last(email).subject).toBe('Zmiana hasła konta Nexus');
    expect(
      (
        await anonymous.request('POST', '/v1/auth/password/reset', {
          token,
          password: 'new secure passphrase 1',
        })
      ).status,
    ).toBe(200);
    expect((await client.request('GET', '/v1/me')).json.code).toBe('session_revoked');
    expect(
      (
        await anonymous.request('POST', '/v1/auth/password/reset', {
          token,
          password: 'another passphrase 2',
        })
      ).json.code,
    ).toBe('invalid_token');
    expect(
      (
        await anonymous.request('POST', '/v1/auth/login', {
          email,
          password: 'new secure passphrase 1',
        })
      ).json.status,
    ).toBe('authenticated');
  });

  it('rejects contextual passwords on reset and expired links', async () => {
    const { email } = await registerVerified(uniqueEmail('reset'));
    const anonymous = new PortalClient(t.app);
    await anonymous.request('POST', '/v1/auth/password/forgot', { email });
    const token = t.mailbox.token(email);
    expect(
      (
        await anonymous.request('POST', '/v1/auth/password/reset', {
          token,
          password: 'lovelace-forever-1',
        })
      ).json.errors[0].pointer,
    ).toBe('/password');
    await anonymous.request('POST', '/v1/auth/password/forgot', { email });
    const expiring = t.mailbox.token(email);
    t.clock.advance(61 * 60 * 1000);
    expect(
      (
        await anonymous.request('POST', '/v1/auth/password/reset', {
          token: expiring,
          password: 'late passphrase 123',
        })
      ).json.code,
    ).toBe('invalid_token');
  });

  it('changes the password with the current one and keeps only this session', async () => {
    const { email, client } = await signedIn();
    const other = new PortalClient(t.app);
    await other.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    expect(
      (
        await client.request('POST', '/v1/me/password', {
          currentPassword: 'wrong wrong wrong',
          newPassword: 'fresh passphrase 42',
        })
      ).json.code,
    ).toBe('invalid_credentials');
    expect(
      (
        await client.request('POST', '/v1/me/password', {
          currentPassword: PASSWORD,
          newPassword: 'ada-lovelace-rocks',
        })
      ).status,
    ).toBe(422);
    expect(
      (
        await client.request('POST', '/v1/me/password', {
          currentPassword: PASSWORD,
          newPassword: 'fresh passphrase 42',
        })
      ).status,
    ).toBe(204);
    expect((await client.request('GET', '/v1/me')).status).toBe(200);
    expect((await other.request('GET', '/v1/me')).json.code).toBe('session_revoked');
  });
});

describe('TOTP and backup codes', () => {
  it('enrols TOTP, requires it at sign-in, rejects replays and accepts backup codes once', async () => {
    const { email, client } = await signedIn();
    const setup = await client.request('POST', '/v1/me/mfa/totp/setup');
    expect(setup.json.otpauthUri).toMatch(
      /^otpauth:\/\/totp\/Nexus%20One:.+\?issuer=Nexus%20One&secret=[A-Z2-7]+&algorithm=SHA1&digits=6&period=30$/,
    );
    expect(setup.json.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
    const totp = totpFor(setup.json.secret);
    expect(
      (await client.request('POST', '/v1/me/mfa/totp/confirm', { code: '000000' })).json.code,
    ).toBe('invalid_totp');
    const confirm = await client.request('POST', '/v1/me/mfa/totp/confirm', {
      code: totp.generate({ timestamp: t.clock.now().getTime() }),
    });
    expect(confirm.json.backupCodes).toHaveLength(10);
    expect(confirm.json.backupCodes[0]).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect((await client.request('POST', '/v1/me/mfa/totp/setup')).json.code).toBe(
      'totp_already_enabled',
    );

    const login = new PortalClient(t.app);
    const first = await login.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    expect(first.json).toMatchObject({ status: 'mfa_required', methods: ['totp', 'backup_code'] });
    expect(login.cookies.has('__Host-nx_rt')).toBe(false);
    t.clock.advance(30_000);
    const code = totp.generate({ timestamp: t.clock.now().getTime() });
    const done = await login.request('POST', '/v1/auth/mfa/verify', {
      challengeId: first.json.challengeId,
      method: 'totp',
      code,
    });
    expect(done.json.status).toBe('authenticated');

    const replay = new PortalClient(t.app);
    const second = await replay.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    expect(
      (
        await replay.request('POST', '/v1/auth/mfa/verify', {
          challengeId: second.json.challengeId,
          method: 'totp',
          code,
        })
      ).json.code,
    ).toBe('invalid_mfa_code');
    const backup = confirm.json.backupCodes[0].toLowerCase().replace(/-/g, ' ');
    expect(
      (
        await replay.request('POST', '/v1/auth/mfa/verify', {
          challengeId: second.json.challengeId,
          method: 'backup_code',
          code: backup,
        })
      ).json.status,
    ).toBe('authenticated');
    expect((await replay.request('GET', '/v1/me')).json.mfa).toEqual({
      totp: true,
      passkeys: 0,
      backupCodesRemaining: 9,
    });

    const third = new PortalClient(t.app);
    const again = await third.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    expect(
      (
        await third.request('POST', '/v1/auth/mfa/verify', {
          challengeId: again.json.challengeId,
          method: 'backup_code',
          code: confirm.json.backupCodes[0],
        })
      ).json.code,
    ).toBe('invalid_mfa_code');
  });

  it('destroys a challenge after five wrong codes', async () => {
    const { email, client } = await signedIn();
    const setup = await client.request('POST', '/v1/me/mfa/totp/setup');
    await client.request('POST', '/v1/me/mfa/totp/confirm', {
      code: totpFor(setup.json.secret).generate({ timestamp: t.clock.now().getTime() }),
    });
    const login = new PortalClient(t.app);
    const { json } = await login.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    for (let i = 0; i < 5; i += 1)
      await login.request('POST', '/v1/auth/mfa/verify', {
        challengeId: json.challengeId,
        method: 'totp',
        code: '123456',
      });
    expect(
      (
        await login.request('POST', '/v1/auth/mfa/verify', {
          challengeId: json.challengeId,
          method: 'totp',
          code: '123456',
        })
      ).json.code,
    ).toBe('mfa_challenge_expired');
  });

  it('requires step-up for security changes and regenerates or disables TOTP', async () => {
    const { email, client } = await signedIn();
    const setup = await client.request('POST', '/v1/me/mfa/totp/setup');
    const totp = totpFor(setup.json.secret);
    expect((await client.request('POST', '/v1/me/mfa/backup-codes')).json.code).toBe(
      'totp_not_enabled',
    );
    await client.request('POST', '/v1/me/mfa/totp/confirm', {
      code: totp.generate({ timestamp: t.clock.now().getTime() }),
    });
    // This session signed in with a password only.
    expect((await client.request('POST', '/v1/me/mfa/backup-codes')).json.code).toBe(
      'step_up_required',
    );
    expect((await client.request('DELETE', '/v1/me/mfa/totp')).json.code).toBe('step_up_required');
    const strong = new PortalClient(t.app);
    const { json } = await strong.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    t.clock.advance(30_000);
    await strong.request('POST', '/v1/auth/mfa/verify', {
      challengeId: json.challengeId,
      method: 'totp',
      code: totp.generate({ timestamp: t.clock.now().getTime() }),
    });
    expect((await strong.request('POST', '/v1/me/mfa/backup-codes')).json.backupCodes).toHaveLength(
      10,
    );
    expect((await strong.request('DELETE', '/v1/me/mfa/totp')).status).toBe(204);
    expect(
      (
        await new PortalClient(t.app).request('POST', '/v1/auth/login', {
          email,
          password: PASSWORD,
        })
      ).json.status,
    ).toBe('authenticated');
    expect(
      (await strong.request('POST', '/v1/me/mfa/totp/confirm', { code: '123456' })).json.code,
    ).toBe('not_found');
  });
});

describe('passkeys', () => {
  const authenticator = () => new VirtualAuthenticator('account.nexus.test', ORIGIN);

  async function addPasskey(client: PortalClient, device: VirtualAuthenticator, name = 'Laptop') {
    const options = await client.request('POST', '/v1/me/passkeys/options');
    const response = device.create(options.json.options);
    return client.request('POST', '/v1/me/passkeys', {
      handle: options.json.handle,
      name,
      response,
    });
  }

  it('registers a passkey and signs in without a password (usernameless)', async () => {
    const { client, accountId } = await signedIn();
    const device = authenticator();
    const added = await addPasskey(client, device);
    expect(added.json).toMatchObject({
      name: 'Laptop',
      transports: ['internal'],
      backupEligible: true,
      backupState: true,
    });
    expect((await client.request('GET', '/v1/me/passkeys')).json.items).toHaveLength(1);
    const anonymous = new PortalClient(t.app);
    const options = await anonymous.request('POST', '/v1/auth/passkeys/options');
    expect(options.json.options.allowCredentials).toBeUndefined();
    const login = await anonymous.request('POST', '/v1/auth/passkeys/verify', {
      handle: options.json.handle,
      response: device.get(options.json.options),
    });
    expect(login.json).toMatchObject({ status: 'authenticated', accountId });
    const replay = await anonymous.request('POST', '/v1/auth/passkeys/verify', {
      handle: options.json.handle,
      response: device.get(options.json.options),
    });
    expect(replay.json.code).toBe('webauthn_challenge_expired');
  });

  it('acts as second factor, can be renamed and removed with step-up', async () => {
    const { email, client } = await signedIn();
    const device = authenticator();
    const added = await addPasskey(client, device, 'Phone');
    const login = new PortalClient(t.app);
    const first = await login.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    expect(first.json.methods).toEqual(['passkey']);
    const options = await login.request('POST', '/v1/auth/mfa/passkey/options', {
      challengeId: first.json.challengeId,
    });
    expect(options.json.options.allowCredentials).toHaveLength(1);
    const done = await login.request('POST', '/v1/auth/mfa/passkey/verify', {
      challengeId: first.json.challengeId,
      handle: options.json.handle,
      response: device.get(options.json.options),
    });
    expect(done.json.status).toBe('authenticated');
    expect(
      (await login.request('PATCH', `/v1/me/passkeys/${added.json.id}`, { name: 'Pixel' })).status,
    ).toBe(204);
    expect((await login.request('PATCH', '/v1/me/passkeys/unknown', { name: 'X' })).status).toBe(
      404,
    );
    expect((await client.request('DELETE', `/v1/me/passkeys/${added.json.id}`)).json.code).toBe(
      'step_up_required',
    );
    expect((await login.request('DELETE', `/v1/me/passkeys/${added.json.id}`)).status).toBe(204);
    expect((await login.request('DELETE', `/v1/me/passkeys/${added.json.id}`)).status).toBe(404);
  });

  it('rejects an assertion from a credential of another account during MFA', async () => {
    const victim = await signedIn();
    const victimDevice = authenticator();
    await addPasskey(victim.client, victimDevice);
    const attacker = await signedIn();
    const attackerDevice = authenticator();
    await addPasskey(attacker.client, attackerDevice);
    const login = new PortalClient(t.app);
    const first = await login.request('POST', '/v1/auth/login', {
      email: victim.email,
      password: PASSWORD,
    });
    const options = await login.request('POST', '/v1/auth/mfa/passkey/options', {
      challengeId: first.json.challengeId,
    });
    const forged = await login.request('POST', '/v1/auth/mfa/passkey/verify', {
      challengeId: first.json.challengeId,
      handle: options.json.handle,
      response: attackerDevice.get(options.json.options),
    });
    expect(forged.json.code).toBe('webauthn_unknown_credential');
  });

  it('rejects a usernameless challenge used to finish another account’s second step', async () => {
    const victim = await signedIn();
    await addPasskey(victim.client, authenticator());
    const attacker = await signedIn();
    const attackerDevice = authenticator();
    await addPasskey(attacker.client, attackerDevice);
    const login = new PortalClient(t.app);
    const first = await login.request('POST', '/v1/auth/login', {
      email: victim.email,
      password: PASSWORD,
    });
    // Handle from the usernameless sign-in options: its challenge is bound to no account.
    const unbound = await login.request('POST', '/v1/auth/passkeys/options');
    const attempt = await login.request('POST', '/v1/auth/mfa/passkey/verify', {
      challengeId: first.json.challengeId,
      handle: unbound.json.handle,
      response: attackerDevice.get(unbound.json.options),
    });
    expect(attempt.json.code).toBe('webauthn_unknown_credential');
    expect(login.accessToken).toBeUndefined();
  });

  it('rejects tampered registrations and wrong challenges', async () => {
    const { client } = await signedIn();
    const options = await client.request('POST', '/v1/me/passkeys/options');
    const response = authenticator().create({
      ...options.json.options,
      challenge: 'bm90LXRoZS1jaGFsbGVuZ2U',
    });
    expect(
      (
        await client.request('POST', '/v1/me/passkeys', {
          handle: options.json.handle,
          name: 'Bad',
          response,
        })
      ).json.code,
    ).toBe('webauthn_verification_failed');
    const other = await signedIn();
    const theirs = await other.client.request('POST', '/v1/me/passkeys/options');
    const stolen = authenticator().create(theirs.json.options);
    expect(
      (
        await client.request('POST', '/v1/me/passkeys', {
          handle: theirs.json.handle,
          name: 'X',
          response: stolen,
        })
      ).json.code,
    ).toBe('webauthn_challenge_mismatch');
  });
});

describe('keys and operations', () => {
  it('publishes Ed25519 verification keys', async () => {
    const res = await new PortalClient(t.app).request('GET', '/.well-known/jwks.json');
    expect(res.headers['cache-control']).toBe('public, max-age=300');
    expect(res.json.keys[0]).toMatchObject({
      kty: 'OKP',
      crv: 'Ed25519',
      alg: 'EdDSA',
      use: 'sig',
    });
    expect(res.json.keys[0].d).toBeUndefined();
  });

  it('reports readiness of PostgreSQL and Valkey', async () => {
    expect((await new PortalClient(t.app).request('GET', '/health/ready')).json).toEqual({
      status: 'ok',
      checks: { database: 'ok', valkey: 'ok' },
    });
  });

  it('rate limits sign-in attempts per IP', async () => {
    const client = new PortalClient(t.app);
    let last;
    for (let i = 0; i < 21; i += 1)
      last = await client.request('POST', '/v1/auth/login', {
        email: uniqueEmail(),
        password: 'x',
      });
    expect(last!.status).toBe(429);
    expect(last!.headers['retry-after']).toBeDefined();
    expect(last!.headers['ratelimit-policy']).toBe('20;w=60');
  });

  it('pages the audit log', async () => {
    const { client } = await signedIn();
    const page = await client.request('GET', '/v1/me/audit?limit=1');
    expect(page.json.items).toHaveLength(1);
    expect(page.json.nextCursor).not.toBeNull();
    const next = await client.request(
      'GET',
      `/v1/me/audit?limit=100&before=${page.json.nextCursor}`,
    );
    expect(next.json.items.length).toBeGreaterThan(0);
    expect(next.json.nextCursor).toBeNull();
  });
});
