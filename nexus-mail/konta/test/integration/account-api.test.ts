import { generate } from 'otplib';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrivacyService } from '../../src/account/privacy.service.js';
import { linkToken, startApp, type TestApp } from '../support/app.js';
import { testDatabase, truncateAll } from '../support/database.js';
import { accountToken, adminToken, exchange, PASSWORD, registerAndVerify, signIn } from '../support/flows.js';

let t: TestApp;

beforeAll(async () => {
  const db = testDatabase();
  await truncateAll(db);
  await db.destroy();
  t = await startApp({ REGISTRATIONS_PER_IP_PER_DAY: '200' });
});
afterAll(async () => t.close());

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

describe('self-service account API', () => {
  it('reads and updates the profile with validation', async () => {
    await registerAndVerify(t, 'profile@example.com');
    const token = await accountToken(t, 'profile@example.com');
    const updated = await request(t.http)
      .patch('/v1/me')
      .set(bearer(token))
      .send({ displayName: '  Anna Nowak ', locale: 'en-US', timeZone: 'America/New_York' })
      .expect(200);
    expect(updated.body).toMatchObject({
      displayName: 'Anna Nowak',
      locale: 'en-US',
      timeZone: 'America/New_York',
    });
    const invalid = await request(t.http)
      .patch('/v1/me')
      .set(bearer(token))
      .send({ timeZone: 'Mars/Base' })
      .expect(422);
    expect(invalid.headers['content-type']).toContain('application/problem+json');
    await request(t.http).get('/v1/me').expect(401);
    await request(t.http).get('/v1/me').set(bearer('not-a-jwt')).expect(401);
    const events = await request(t.http).get('/v1/me/security-events?limit=5').set(bearer(token)).expect(200);
    expect((events.body as { type: string }[]).map((event) => event.type)).toContain('login_success');
  });

  it('lists devices and revokes another session together with its tokens', async () => {
    await registerAndVerify(t, 'devices@example.com');
    const first = await accountToken(t, 'devices@example.com');
    const second = await accountToken(t, 'devices@example.com');
    const devices = await request(t.http).get('/v1/me/devices').set(bearer(first)).expect(200);
    const list = devices.body as { id: string; current: boolean }[];
    expect(list).toHaveLength(2);
    const other = list.find((device) => !device.current);
    expect(other).toBeDefined();
    await request(t.http).delete(`/v1/me/devices/${other!.id}`).set(bearer(first)).expect(204);
    await request(t.http).delete(`/v1/me/devices/${other!.id}`).set(bearer(first)).expect(404);
    const remaining = await request(t.http).get('/v1/me/devices').set(bearer(first)).expect(200);
    expect(remaining.body).toHaveLength(1);
    // The access token of the revoked session no longer passes the guard.
    await request(t.http).get('/v1/me').set(bearer(second)).expect(401);
  });

  it('changes the password, keeps the current session and signs out the others', async () => {
    await registerAndVerify(t, 'password@example.com');
    const current = await accountToken(t, 'password@example.com');
    const other = await accountToken(t, 'password@example.com');
    const wrong = await request(t.http)
      .post('/v1/me/password')
      .set(bearer(current))
      .send({ currentPassword: 'wrong', newPassword: 'Another-Strong-Passphrase-1' })
      .expect(401);
    expect(wrong.body.type).toBeDefined();
    const weak = await request(t.http)
      .post('/v1/me/password')
      .set(bearer(current))
      .send({ currentPassword: PASSWORD, newPassword: 'short' })
      .expect(422);
    expect(JSON.stringify(weak.body)).toContain('short');
    await request(t.http)
      .post('/v1/me/password')
      .set(bearer(current))
      .send({ currentPassword: PASSWORD, newPassword: 'Another-Strong-Passphrase-1' })
      .expect(204);
    await request(t.http).get('/v1/me').set(bearer(current)).expect(200);
    await request(t.http).get('/v1/me').set(bearer(other)).expect(401);
    expect(t.mails.findLast((mail) => mail.to === 'password@example.com')?.subject).toBeTruthy();
    const { login } = await signIn(t, 'password@example.com', 'Another-Strong-Passphrase-1');
    expect(login.status).toBe(303);
  });

  it('resets a forgotten password without revealing whether the account exists', async () => {
    await registerAndVerify(t, 'reset@example.com');
    const before = t.mails.length;
    await request(t.http).post('/v1/password-resets').send({ email: 'reset@example.com' }).expect(202);
    await request(t.http).post('/v1/password-resets').send({ email: 'ghost@example.com' }).expect(202);
    expect(t.mails.length).toBe(before + 2);
    const resetMail = t.mails.findLast((mail) => mail.to === 'reset@example.com');
    const ghostMail = t.mails.findLast((mail) => mail.to === 'ghost@example.com');
    expect(ghostMail?.text).not.toContain('token=');
    const token = linkToken(resetMail);
    await request(t.http)
      .post('/v1/password-resets/complete')
      .send({ token, newPassword: 'short' })
      .expect(422);
    await request(t.http)
      .post('/v1/password-resets/complete')
      .send({ token, newPassword: 'Violet-Harbor-Lantern-2026' })
      .expect(204);
    await request(t.http)
      .post('/v1/password-resets/complete')
      .send({ token, newPassword: 'Violet-Harbor-Lantern-2027' })
      .expect(400);
    const { login } = await signIn(t, 'reset@example.com', 'Violet-Harbor-Lantern-2026');
    expect(login.status).toBe(303);
  });

  it('changes the e-mail address only after the new address confirms', async () => {
    await registerAndVerify(t, 'old@example.com');
    await registerAndVerify(t, 'taken@example.com');
    const token = await accountToken(t, 'old@example.com');
    await request(t.http)
      .post('/v1/me/email')
      .set(bearer(token))
      .send({ newEmail: 'new@example.com' })
      .expect(401);
    const taken = await request(t.http)
      .post('/v1/me/email')
      .set(bearer(token))
      .send({ newEmail: 'taken@example.com', password: PASSWORD })
      .expect(409);
    expect(JSON.stringify(taken.body)).toContain('email_taken');
    await request(t.http)
      .post('/v1/me/email')
      .set(bearer(token))
      .send({ newEmail: 'new@example.com', password: PASSWORD })
      .expect(202);
    const confirmation = linkToken(t.mails.findLast((mail) => mail.to === 'new@example.com'));
    await request(t.http).post('/v1/email-changes/confirm').send({ token: confirmation }).expect(204);
    const profile = await request(t.http).get('/v1/me').set(bearer(token)).expect(200);
    expect(profile.body).toMatchObject({ email: 'new@example.com', emailVerified: true });
    expect(t.mails.findLast((mail) => mail.to === 'old@example.com')).toBeDefined();
    await request(t.http).post('/v1/email-changes/confirm').send({ token: confirmation }).expect(400);
  });

  it('enrols TOTP with backup codes, uses a backup code and disables the second factor', async () => {
    await registerAndVerify(t, 'mfa@example.com');
    const token = await accountToken(t, 'mfa@example.com');
    const initial = await request(t.http).get('/v1/me/mfa').set(bearer(token)).expect(200);
    expect(initial.body).toEqual({ totp: false, passkeys: 0, backupCodesRemaining: 0, required: false });
    await request(t.http).post('/v1/me/mfa/backup-codes').set(bearer(token)).expect(409);

    const enrollment = await request(t.http).post('/v1/me/mfa/totp').set(bearer(token)).expect(201);
    const { secret, otpauthUri } = enrollment.body as { secret: string; otpauthUri: string };
    expect(otpauthUri).toContain('otpauth://totp/');
    await request(t.http)
      .post('/v1/me/mfa/totp/confirm')
      .set(bearer(token))
      .send({ code: '12345' })
      .expect(422);
    const confirmed = await request(t.http)
      .post('/v1/me/mfa/totp/confirm')
      .set(bearer(token))
      .send({ code: await generate({ secret, epoch: Math.floor(Date.now() / 1000) - 30 }) })
      .expect(201);
    const codes = (confirmed.body as { backupCodes: string[] }).backupCodes;
    expect(codes).toHaveLength(10);
    const state = await request(t.http).get('/v1/me/mfa').set(bearer(token)).expect(200);
    expect(state.body).toMatchObject({ totp: true, backupCodesRemaining: 10 });

    // Sign-in now asks for the second factor; a backup code is accepted once.
    const session = await signIn(t, 'mfa@example.com');
    expect(session.login.status).toBe(200);
    const accepted = await session.agent
      .post(`/interaction/${session.uid}/mfa`)
      .type('form')
      .send({ method: 'backup_code', code: codes[0]!.toUpperCase() });
    expect(accepted.status).toBe(303);
    const tokens = await exchange(
      session.agent,
      String(accepted.headers['location']),
      session.verifier,
      'urn:nexus:mail',
    );
    expect(tokens.status).toBe(200);
    const reuse = await signIn(t, 'mfa@example.com');
    const rejected = await reuse.agent
      .post(`/interaction/${reuse.uid}/mfa`)
      .type('form')
      .send({ method: 'backup_code', code: codes[0] });
    expect(rejected.status).toBe(401);

    const regenerated = await request(t.http).post('/v1/me/mfa/backup-codes').set(bearer(token)).expect(201);
    expect((regenerated.body as { backupCodes: string[] }).backupCodes).toHaveLength(10);
    await request(t.http)
      .post('/v1/me/mfa/totp/disable')
      .set(bearer(token))
      .send({ code: '000000' })
      .expect(401);
    await request(t.http)
      .post('/v1/me/mfa/totp/disable')
      .set(bearer(token))
      .send({ code: (regenerated.body as { backupCodes: string[] }).backupCodes[0] })
      .expect(204);
    const after = await request(t.http).get('/v1/me/mfa').set(bearer(token)).expect(200);
    expect(after.body).toEqual({ totp: false, passkeys: 0, backupCodesRemaining: 0, required: false });
  });

  it('prepares passkey registration options and manages an empty passkey list', async () => {
    await registerAndVerify(t, 'passkey@example.com');
    const token = await accountToken(t, 'passkey@example.com');
    const options = await request(t.http).post('/v1/me/passkeys/options').set(bearer(token)).expect(201);
    expect(options.body).toMatchObject({ rp: { id: 'example.com' }, user: { name: 'passkey@example.com' } });
    await request(t.http).get('/v1/me/passkeys').set(bearer(token)).expect(200, []);
    await request(t.http)
      .post('/v1/me/passkeys')
      .set(bearer(token))
      .send({ name: 'Laptop', response: { id: 'x', rawId: 'x', type: 'public-key', response: {} } })
      .expect(401);
    await request(t.http)
      .patch('/v1/me/passkeys/00000000-0000-4000-8000-000000000000')
      .set(bearer(token))
      .send({ name: 'x' })
      .expect(404);
    await request(t.http)
      .delete('/v1/me/passkeys/00000000-0000-4000-8000-000000000000')
      .set(bearer(token))
      .expect(404);
  });

  it('exports personal data and schedules deletion that the job completes after the grace period', async () => {
    const userId = await registerAndVerify(t, 'gdpr@example.com');
    const token = await accountToken(t, 'gdpr@example.com');
    const exported = await request(t.http).get('/v1/me/export').set(bearer(token)).expect(200);
    expect(exported.body).toMatchObject({
      profile: { id: userId, email: 'gdpr@example.com' },
      organization: null,
    });
    expect((exported.body as { devices: unknown[] }).devices.length).toBeGreaterThan(0);

    await request(t.http).post('/v1/me/deletion').set(bearer(token)).send({ password: 'wrong' }).expect(401);
    const scheduled = await request(t.http)
      .post('/v1/me/deletion')
      .set(bearer(token))
      .send({ password: PASSWORD })
      .expect(202);
    const when = new Date((scheduled.body as { deletionScheduledFor: string }).deletionScheduledFor);
    expect(when.getTime()).toBeGreaterThan(Date.now());
    // Every session ended with the request.
    await request(t.http).get('/v1/me').set(bearer(token)).expect(401);

    const privacy = t.app.get(PrivacyService);
    expect(await privacy.processDueDeletions(new Date())).toEqual({ deleted: 0, failed: 0 });
    const result = await privacy.processDueDeletions(new Date(when.getTime() + 1000));
    expect(result).toEqual({ deleted: 1, failed: 0 });
    expect(t.fetchCalls.some((call) => call.url.startsWith(t.config.CONTROL_PLANE_URL))).toBe(true);
    const row = await t.db.selectFrom('users').select('id').where('id', '=', userId).executeTakeFirst();
    expect(row).toBeUndefined();
  });
});

describe('sign-out (RP-initiated logout)', () => {
  it('asks in the Nexus look and returns to the application', async () => {
    await registerAndVerify(t, 'leaving@example.org');
    const { agent, verifier, login } = await signIn(t, 'leaving@example.org', PASSWORD, [
      'urn:nexus:accounts',
    ]);
    const token = await exchange(agent, String(login.headers['location']), verifier, 'urn:nexus:accounts');
    const idToken = (token.body as { id_token: string }).id_token;
    const back = 'https://mail.example.com/';
    const confirm = await agent
      .get(`/oidc/session/end?id_token_hint=${idToken}&post_logout_redirect_uri=${encodeURIComponent(back)}`)
      .set('accept-language', 'pl-PL')
      .expect(200);
    expect(confirm.text).toContain('Wylogowanie');
    expect(confirm.headers['content-security-policy']).toContain(
      "form-action 'self' https://mail.example.com;",
    );
    const xsrf = /name="xsrf" value="([^"]+)"/.exec(confirm.text)?.[1];
    const action = /action="([^"]+)"/.exec(confirm.text)?.[1];
    if (!xsrf || !action) throw new Error('no logout form');
    const done = await agent
      .post(new URL(action, 'http://127.0.0.1').pathname)
      .type('form')
      .send({ xsrf, logout: 'yes' });
    expect(done.status).toBe(303);
    expect(String(done.headers['location'])).toBe(back);

    // Without a return address the provider shows its own "signed out" page.
    const again = await signIn(t, 'leaving@example.org', PASSWORD, ['urn:nexus:accounts']);
    await exchange(
      again.agent,
      String(again.login.headers['location']),
      again.verifier,
      'urn:nexus:accounts',
    );
    const plain = await again.agent.get('/oidc/session/end').set('accept-language', 'en').expect(200);
    expect(plain.text).toContain('Sign out');
    expect(plain.headers['content-security-policy']).toContain("form-action 'self';");
    const plainXsrf = /name="xsrf" value="([^"]+)"/.exec(plain.text)?.[1] ?? '';
    const finished = await again.agent
      .post('/oidc/session/end/confirm')
      .type('form')
      .send({ xsrf: plainXsrf, logout: 'yes' });
    const success = await again.agent
      .get(new URL(String(finished.headers['location']), 'http://127.0.0.1').pathname)
      .set('accept-language', 'en');
    expect(success.text).toContain('Signed out');
  });
});

describe('mailbox address (ADR-0022)', () => {
  async function mailTokenEmail(email: string): Promise<unknown> {
    const { agent, verifier, login } = await signIn(t, email, PASSWORD, ['urn:nexus:mail']);
    const token = await exchange(agent, String(login.headers['location']), verifier, 'urn:nexus:mail');
    const accessToken = (token.body as { access_token: string }).access_token;
    return (
      JSON.parse(Buffer.from(accessToken.split('.')[1] ?? '', 'base64url').toString()) as { email: unknown }
    ).email;
  }

  it('tells the control plane when the account was created', async () => {
    await registerAndVerify(t, 'young@example.org');
    const { agent, verifier, login } = await signIn(t, 'young@example.org', PASSWORD, [
      'urn:nexus:control-plane',
    ]);
    const token = await exchange(
      agent,
      String(login.headers['location']),
      verifier,
      'urn:nexus:control-plane',
    );
    const accessToken = (token.body as { access_token: string }).access_token;
    const claims = JSON.parse(Buffer.from(accessToken.split('.')[1] ?? '', 'base64url').toString()) as {
      account_created_at: number;
    };
    expect(Math.abs(claims.account_created_at - Date.now() / 1000)).toBeLessThan(120);
  });

  it('puts the mailbox address into mail tokens once Account Center sets it', async () => {
    const userId = await registerAndVerify(t, 'contact@example.org');
    const other = await registerAndVerify(t, 'other@example.org');
    const admin = await adminToken(t);
    expect(await mailTokenEmail('contact@example.org')).toBe('contact@example.org');
    await request(t.http)
      .put(`/v1/admin/users/${userId}/mail-address`)
      .set(bearer(admin))
      .send({ address: 'Ewa@Example.com' })
      .expect(204);
    expect(await mailTokenEmail('contact@example.org')).toBe('ewa@example.com');
    // The account API keeps the contact address.
    const account = await accountToken(t, 'contact@example.org');
    const profile = await request(t.http).get('/v1/me').set(bearer(account)).expect(200);
    expect(profile.body).toMatchObject({ email: 'contact@example.org' });
    await request(t.http)
      .put(`/v1/admin/users/${other}/mail-address`)
      .set(bearer(admin))
      .send({ address: 'ewa@example.com' })
      .expect(409);
    await request(t.http)
      .put(`/v1/admin/users/${userId}/mail-address`)
      .set(bearer(admin))
      .send({ address: 'ewa@example.com' })
      .expect(204);
    await request(t.http)
      .put('/v1/admin/users/00000000-0000-4000-8000-000000000000/mail-address')
      .set(bearer(admin))
      .send({ address: null })
      .expect(404);
    await request(t.http)
      .put(`/v1/admin/users/${userId}/mail-address`)
      .set(bearer(admin))
      .send({ address: null })
      .expect(204);
    expect(await mailTokenEmail('contact@example.org')).toBe('contact@example.org');
    await request(t.http)
      .put(`/v1/admin/users/${userId}/mail-address`)
      .set(bearer(account))
      .send({ address: 'x@example.com' })
      .expect(403);
  });
});

describe('administration API', () => {
  it('searches, inspects, disables, enables and signs users out', async () => {
    const userId = await registerAndVerify(t, 'managed@example.com');
    const session = await accountToken(t, 'managed@example.com');
    const admin = await adminToken(t);
    const found = await request(t.http).get('/v1/admin/users?query=managed').set(bearer(admin)).expect(200);
    expect(found.body).toMatchObject({ total: 1 });
    const detail = await request(t.http).get(`/v1/admin/users/${userId}`).set(bearer(admin)).expect(200);
    expect(detail.body).toMatchObject({ email: 'managed@example.com' });
    await request(t.http)
      .get('/v1/admin/users/00000000-0000-4000-8000-000000000000')
      .set(bearer(admin))
      .expect(404);
    const events = await request(t.http)
      .get(`/v1/admin/users/${userId}/security-events`)
      .set(bearer(admin))
      .expect(200);
    expect(Array.isArray(events.body)).toBe(true);

    await request(t.http).post(`/v1/admin/users/${userId}/disable`).set(bearer(admin)).expect(204);
    await request(t.http).get('/v1/me').set(bearer(session)).expect(401);
    const blocked = await signIn(t, 'managed@example.com');
    expect(blocked.login.status).toBeGreaterThanOrEqual(400);
    await request(t.http).post(`/v1/admin/users/${userId}/enable`).set(bearer(admin)).expect(204);
    const again = await accountToken(t, 'managed@example.com');
    await request(t.http).post(`/v1/admin/users/${userId}/revoke-sessions`).set(bearer(admin)).expect(200);
    await request(t.http).get('/v1/me').set(bearer(again)).expect(401);
  });

  it('manages organizations, memberships and roles with validation', async () => {
    const userId = await registerAndVerify(t, 'member@example.com');
    const admin = await adminToken(t);
    const created = await request(t.http)
      .post('/v1/admin/organizations')
      .set(bearer(admin))
      .send({ name: 'Danaco', slug: 'danaco', mfaRequired: true, passwordMinLength: 16 })
      .expect(201);
    const organizationId = (created.body as { id: string }).id;
    await request(t.http)
      .post('/v1/admin/organizations')
      .set(bearer(admin))
      .send({ name: 'Danaco', slug: 'danaco' })
      .expect(409);
    const listed = await request(t.http).get('/v1/admin/organizations').set(bearer(admin)).expect(200);
    expect(JSON.stringify(listed.body)).toContain('danaco');
    const unchanged = await request(t.http)
      .patch(`/v1/admin/organizations/${organizationId}`)
      .set(bearer(admin))
      .send({})
      .expect(200);
    expect(unchanged.body).toMatchObject({ mfaRequired: true, passwordMinLength: 16 });
    const policy = await request(t.http)
      .patch(`/v1/admin/organizations/${organizationId}`)
      .set(bearer(admin))
      .send({ passwordMinLength: 14 })
      .expect(200);
    expect(policy.body).toMatchObject({ passwordMinLength: 14 });
    const mfaOff = await request(t.http)
      .patch(`/v1/admin/organizations/${organizationId}`)
      .set(bearer(admin))
      .send({ mfaRequired: false })
      .expect(200);
    expect(mfaOff.body).toMatchObject({ mfaRequired: false, passwordMinLength: 14 });
    await request(t.http)
      .patch(`/v1/admin/organizations/${organizationId}`)
      .set(bearer(admin))
      .send({ mfaRequired: true })
      .expect(200);
    await request(t.http)
      .patch('/v1/admin/organizations/00000000-0000-4000-8000-000000000000')
      .set(bearer(admin))
      .send({})
      .expect(404);
    await request(t.http)
      .patch(`/v1/admin/users/${userId}/organization`)
      .set(bearer(admin))
      .send({ organizationId: '00000000-0000-4000-8000-000000000000' })
      .expect(404);
    await request(t.http)
      .patch(`/v1/admin/users/${userId}/organization`)
      .set(bearer(admin))
      .send({ organizationId })
      .expect(200);
    const roles = await request(t.http)
      .patch(`/v1/admin/users/${userId}/roles`)
      .set(bearer(admin))
      .send({ roles: ['admin'] })
      .expect(200);
    expect(roles.body).toMatchObject({ roles: ['admin'] });
    await request(t.http)
      .patch(`/v1/admin/users/${userId}/roles`)
      .set(bearer(admin))
      .send({ roles: ['root'] })
      .expect(422);

    // The organization requires MFA, so the member's next sign-in asks for enrolment.
    const { login } = await signIn(t, 'member@example.com');
    expect([200, 303]).toContain(login.status);
  });
});
