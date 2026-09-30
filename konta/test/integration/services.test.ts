import { generate } from 'otplib';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EmailChangeService } from '../../src/account/email-change.service.js';
import { PasswordService } from '../../src/account/password.service.js';
import { PrivacyService } from '../../src/account/privacy.service.js';
import { AuthenticationService } from '../../src/authentication/authentication.service.js';
import type { RequestContext } from '../../src/common/request-context.js';
import { TotpService } from '../../src/mfa/totp.service.js';
import { SessionRevocationService } from '../../src/oidc/session-revocation.service.js';
import { RateLimitService } from '../../src/rate-limit/rate-limit.service.js';
import { UsersRepository } from '../../src/users/users.repository.js';
import { VerificationTokensService } from '../../src/verification/verification-tokens.service.js';
import { linkToken, startApp, type TestApp } from '../support/app.js';
import { testDatabase, truncateAll } from '../support/database.js';
import { accountToken, PASSWORD, registerAndVerify } from '../support/flows.js';

let t: TestApp;
const context: RequestContext = { ip: '192.0.2.10', userAgent: 'vitest' };

beforeAll(async () => {
  const db = testDatabase();
  await truncateAll(db);
  await db.destroy();
  t = await startApp({ REGISTRATIONS_PER_IP_PER_DAY: '200' });
});
afterAll(async () => t.close());

async function federatedUser(email: string): Promise<string> {
  const user = await t.app.get(UsersRepository).create({
    email,
    display_name: 'Federated',
    password_hash: null,
    password_changed_at: null,
    status: 'active',
    locale: 'pl-PL',
  });
  return user.id;
}

describe('accounts without a password (federated sign-in)', () => {
  it('may change the e-mail and schedule deletion without a password but cannot change a password', async () => {
    const id = await federatedUser('sso@example.com');
    await t.app.get(EmailChangeService).request(id, { newEmail: 'sso2@example.com' }, context);
    expect(t.mails.findLast((mail) => mail.to === 'sso2@example.com')).toBeDefined();
    await expect(
      t.app
        .get(PasswordService)
        .change(id, { currentPassword: 'x', newPassword: 'Violet-Harbor-Lantern-2026' }, context, null),
    ).rejects.toMatchObject({ status: 404 });
    const when = await t.app
      .get(PrivacyService)
      .scheduleDeletion(id, {}, context, new Date('2026-01-01T00:00:00Z'));
    expect(when.toISOString()).toBe('2026-01-15T00:00:00.000Z');
  });
});

describe('edge cases of account services', () => {
  it('rejects operations on missing accounts', async () => {
    const missing = '00000000-0000-4000-8000-000000000000';
    await expect(
      t.app.get(EmailChangeService).request(missing, { newEmail: 'x@example.com' }, context),
    ).rejects.toMatchObject({ status: 404 });
    await expect(t.app.get(PrivacyService).export(missing, context)).rejects.toMatchObject({ status: 404 });
    await expect(t.app.get(PrivacyService).scheduleDeletion(missing, {}, context)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('refuses an e-mail change whose address was taken after the link was sent, and a link for a deleted user', async () => {
    const id = await registerAndVerify(t, 'race@example.com');
    await t.app
      .get(EmailChangeService)
      .request(id, { newEmail: 'contested@example.com', password: PASSWORD }, context);
    const link = linkToken(t.mails.findLast((mail) => mail.to === 'contested@example.com'));
    await registerAndVerify(t, 'contested@example.com');
    await expect(t.app.get(EmailChangeService).confirm({ token: link }, context)).rejects.toMatchObject({
      status: 409,
    });

    const gone = await registerAndVerify(t, 'gone@example.com');
    await t.app
      .get(EmailChangeService)
      .request(gone, { newEmail: 'gone2@example.com', password: PASSWORD }, context);
    const goneLink = linkToken(t.mails.findLast((mail) => mail.to === 'gone2@example.com'));
    const tokens = t.app.get(VerificationTokensService);
    const pending = await tokens.peek(goneLink, 'email_change');
    expect(pending.userId).toBe(gone);
    await t.app.get(UsersRepository).delete(gone);
    await expect(t.app.get(EmailChangeService).confirm({ token: goneLink }, context)).rejects.toMatchObject({
      status: 400,
    });
    await expect(tokens.peek('x'.repeat(43), 'email_change')).rejects.toMatchObject({ status: 400 });
  });

  it('activates a pending account through a password reset, which proves control of the mailbox', async () => {
    await request(t.http)
      .post('/v1/registrations')
      .send({ email: 'pending@example.com', password: PASSWORD, displayName: 'P' })
      .expect(202);
    await request(t.http).post('/v1/password-resets').send({ email: 'pending@example.com' }).expect(202);
    const link = linkToken(t.mails.findLast((mail) => mail.text.includes('reset-password')));
    await request(t.http)
      .post('/v1/password-resets/complete')
      .send({ token: link, newPassword: 'Violet-Harbor-Lantern-2026' })
      .expect(204);
    const user = await t.app.get(UsersRepository).byEmail('pending@example.com');
    expect(user).toMatchObject({ status: 'active' });
    expect(user?.email_verified_at).not.toBeNull();
    await request(t.http).post('/v1/password-resets').send({ email: 'pending@example.com' }).expect(202);
    const second = linkToken(t.mails.findLast((mail) => mail.text.includes('reset-password')));
    await t.app.get(UsersRepository).delete(user!.id);
    await request(t.http)
      .post('/v1/password-resets/complete')
      .send({ token: second, newPassword: 'Violet-Harbor-Lantern-2027' })
      .expect(400);
  });

  it('keeps the account when the control plane refuses to delete its mailboxes', async () => {
    // The second instance shares the database, so it needs the same key to open the stored signing keys.
    const refusing = await startApp(
      { REGISTRATIONS_PER_IP_PER_DAY: '200', DATA_ENCRYPTION_KEY: t.config.DATA_ENCRYPTION_KEY },
      () => Promise.resolve(new Response(null, { status: 409 })),
    );
    try {
      const id = await registerAndVerify(refusing, 'held@example.com');
      await refusing.app
        .get(PrivacyService)
        .scheduleDeletion(id, { password: PASSWORD }, context, new Date('2026-01-01T00:00:00Z'));
      const result = await refusing.app
        .get(PrivacyService)
        .processDueDeletions(new Date('2026-02-01T00:00:00Z'));
      // Every due account (including ones scheduled by earlier tests) is kept while the control plane refuses.
      expect(result.deleted).toBe(0);
      expect(result.failed).toBeGreaterThanOrEqual(1);
      expect(await refusing.app.get(UsersRepository).byId(id)).toBeDefined();
    } finally {
      await refusing.close();
    }
  });

  it('exports the organization of a member', async () => {
    const id = await registerAndVerify(t, 'orgmember@example.com');
    const organization = await t.db
      .insertInto('organizations')
      .values({ name: 'Org', slug: 'org-export', mfa_required: false, password_min_length: 20 })
      .returning('id')
      .executeTakeFirstOrThrow();
    await t.app.get(UsersRepository).update(id, { organization_id: organization.id });
    const exported = await t.app.get(PrivacyService).export(id, context);
    expect(exported['organization']).toMatchObject({ slug: 'org-export' });
    expect(await t.app.get(UsersRepository).organizationPasswordMinLength(organization.id)).toBe(20);
    expect(await t.app.get(UsersRepository).organizationPasswordMinLength(null)).toBeNull();
    // The organization policy raises the minimum length above the global one.
    const token = await accountToken(t, 'orgmember@example.com');
    const weak = await request(t.http)
      .post('/v1/me/password')
      .set({ authorization: `Bearer ${token}` })
      .send({ currentPassword: PASSWORD, newPassword: 'Violet-Harbor-26' })
      .expect(422);
    expect(JSON.stringify(weak.body)).toContain('too_short');
  });

  it('searches users with LIKE metacharacters taken literally', async () => {
    await registerAndVerify(t, 'percent_user@example.com');
    const users = t.app.get(UsersRepository);
    expect((await users.search('percent_user', 10, 0)).total).toBe(1);
    expect((await users.search('%', 10, 0)).total).toBe(0);
  });

  it('unlocks and restores accounts on admission', async () => {
    const id = await registerAndVerify(t, 'admit@example.com');
    const users = t.app.get(UsersRepository);
    const auth = t.app.get(AuthenticationService);
    await users.update(id, {
      status: 'deletion_scheduled',
      deletion_scheduled_for: new Date(),
      failed_login_count: 2,
    });
    const admitted = await auth.admit((await users.byId(id))!, context);
    expect(admitted).toMatchObject({ status: 'active', deletion_scheduled_for: null, failed_login_count: 0 });
    await users.update(id, { status: 'disabled' });
    await expect(auth.admit((await users.byId(id))!, context)).rejects.toMatchObject({
      code: 'account_disabled',
    });
  });
});

describe('TOTP edge cases', () => {
  it('refuses confirmation without a pending enrolment and verification when disabled', async () => {
    const id = await registerAndVerify(t, 'totp-edge@example.com');
    const totp = t.app.get(TotpService);
    await expect(totp.confirm(id, '123456')).rejects.toMatchObject({ status: 404 });
    expect(await totp.verify(id, '123456')).toBe(false);
    const enrollment = await totp.begin(id, 'totp-edge@example.com');
    await expect(totp.confirm(id, '000000')).rejects.toMatchObject({ code: 'invalid_second_factor' });
    await totp.confirm(id, await generate({ secret: enrollment.secret }));
    await expect(totp.confirm(id, '123456')).rejects.toMatchObject({ status: 404 });
    expect(await totp.verify(id, 'abcdef')).toBe(false);
    expect(await totp.verify(id, await generate({ secret: enrollment.secret }))).toBe(false);
  });
});

describe('maintenance helpers', () => {
  it('purges old verification tokens and resets rate limits', async () => {
    const tokens = t.app.get(VerificationTokensService);
    expect(await tokens.purgeExpired(new Date('2100-01-01T00:00:00Z'))).toBeGreaterThan(0);
    const limits = t.app.get(RateLimitService);
    const rule = { name: 'test:rule', points: 1, durationSeconds: 60 };
    await limits.consume(rule, 'subject');
    await expect(limits.consume(rule, 'subject')).rejects.toMatchObject({ code: 'rate_limited' });
    await limits.reset(rule, 'subject');
    await limits.consume(rule, 'subject');
  });

  it('revokes all sessions of a user except the current one', async () => {
    await registerAndVerify(t, 'sessions@example.com');
    await accountToken(t, 'sessions@example.com');
    const kept = await accountToken(t, 'sessions@example.com');
    const user = await t.app.get(UsersRepository).byEmail('sessions@example.com');
    const devices = await t.db
      .selectFrom('devices')
      .select('session_uid')
      .where('user_id', '=', user!.id)
      .execute();
    const keep = devices.at(-1)!.session_uid;
    const revoked = await t.app.get(SessionRevocationService).revokeAllForUser(user!.id, keep);
    expect(revoked).toBe(1);
    await request(t.http)
      .get('/v1/me')
      .set({ authorization: `Bearer ${kept}` })
      .expect(200);
  });
});

describe('remaining service branches', () => {
  it('treats a missing organization as having no password policy', async () => {
    expect(
      await t.app.get(UsersRepository).organizationPasswordMinLength('00000000-0000-4000-8000-000000000000'),
    ).toBeNull();
  });

  it('verifies an address without changing the status of an active or disabled account', async () => {
    const { RegistrationService } = await import('../../src/registration/registration.service.js');
    const registration = t.app.get(RegistrationService);
    const id = await registerAndVerify(t, 'reverify@example.com');
    const tokens = t.app.get(VerificationTokensService);
    const again = await tokens.issue(id, 'email_verification');
    expect(await registration.verifyEmail({ token: again }, context)).toEqual({ userId: id });
    expect(await t.app.get(UsersRepository).byId(id)).toMatchObject({ status: 'active' });
    const orphan = await tokens.issue(id, 'email_verification');
    await t.app.get(UsersRepository).update(id, { status: 'disabled' });
    expect(await registration.verifyEmail({ token: orphan }, context)).toEqual({ userId: id });
    expect(await t.app.get(UsersRepository).byId(id)).toMatchObject({ status: 'disabled' });
  });

  it('checks TOTP only for confirmed authenticators and remembers the last accepted step', async () => {
    const id = await registerAndVerify(t, 'steps@example.com');
    const totp = t.app.get(TotpService);
    const enrollment = await totp.begin(id, 'steps@example.com');
    expect(await totp.verify(id, await generate({ secret: enrollment.secret }))).toBe(false);
    await totp.confirm(
      id,
      await generate({ secret: enrollment.secret, epoch: Math.floor(Date.now() / 1000) - 30 }),
    );
    expect(await totp.verify(id, await generate({ secret: enrollment.secret }))).toBe(true);
  });

  it('postpones deletion when the lifecycle call fails with a non-error value', async () => {
    const failing = await startApp(
      { REGISTRATIONS_PER_IP_PER_DAY: '200', DATA_ENCRYPTION_KEY: t.config.DATA_ENCRYPTION_KEY },
      () => Promise.reject('connection refused'),
    );
    try {
      const id = await registerAndVerify(failing, 'nonerror@example.com');
      await failing.app
        .get(PrivacyService)
        .scheduleDeletion(id, { password: PASSWORD }, context, new Date('2026-01-01T00:00:00Z'));
      const result = await failing.app
        .get(PrivacyService)
        .processDueDeletions(new Date('2026-02-01T00:00:00Z'));
      expect(result.failed).toBeGreaterThanOrEqual(1);
    } finally {
      await failing.close();
    }
  });
});
