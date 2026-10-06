import { createHmac, randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createLocalJWKSet, jwtVerify } from 'jose';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DELETION_GRACE_DAYS } from '../../src/privacy/privacy.service';
import { ORIGIN, PortalClient, startApp, uniqueEmail, type TestApp } from '../support/app';

let t: TestApp;
let tNoPayments: TestApp;
const PASSWORD = 'correct horse battery staple';
const WEBHOOK_SECRET = 'whsec_test_secret';

/** Test double of the Nexus Cloud / assistant internal APIs; verifies service tokens via JWKS. */
class InternalServices {
  server!: Server;
  url = '';
  avatars = new Map<string, Buffer>();
  fileIds = new Map<string, string>();
  deleted: string[] = [];
  failDeletes = false;

  async start(jwks: () => Promise<{ keys: never[] }>) {
    this.server = createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const c of req as IncomingMessage) chunks.push(c as Buffer);
      const token = String(req.headers.authorization ?? '').replace('Bearer ', '');
      try {
        // One double serves both services, so it accepts either audience and records which one called.
        const { payload } = await jwtVerify(token, createLocalJWKSet(await jwks()), {
          issuer: ORIGIN,
          audience: ['cloud', 'assistant'],
        });
        if (payload.svc !== 'account') throw new Error('not a service token');
        if (req.method === 'PUT' && req.url === '/v1/internal/avatars') {
          this.avatars.set(String(payload.sub), Buffer.concat(chunks));
          const fileId = randomUUID();
          this.fileIds.set(String(payload.sub), fileId);
          res
            .writeHead(200, { 'content-type': 'application/json' })
            .end(JSON.stringify({ fileId }));
        } else if (req.method === 'DELETE' && req.url === '/v1/internal/avatars') {
          this.avatars.delete(String(payload.sub));
          res.writeHead(204).end();
        } else if (req.method === 'DELETE' && req.url?.startsWith('/v1/internal/accounts/')) {
          if (this.failDeletes) return res.writeHead(503).end();
          this.deleted.push(`${payload.aud}:${req.url.split('/').pop()}`);
          res.writeHead(204).end();
        } else res.writeHead(404).end();
      } catch {
        res.writeHead(401).end();
      }
    });
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }
}

/** Test double of the Stripe REST API endpoints used by the provider. */
class FakeStripe {
  server!: Server;
  url = '';
  requests: { path: string; form: URLSearchParams; auth: string }[] = [];
  async start() {
    this.server = createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const form = new URLSearchParams(Buffer.concat(chunks).toString());
      this.requests.push({ path: req.url ?? '', form, auth: String(req.headers.authorization) });
      res.setHeader('content-type', 'application/json');
      if (req.url === '/v1/checkout/sessions')
        return res.end(JSON.stringify({ id: 'cs_1', url: 'https://checkout.stripe.test/cs_1' }));
      if (req.url === '/v1/billing_portal/sessions')
        return res.end(JSON.stringify({ id: 'bps_1', url: 'https://billing.stripe.test/bps_1' }));
      res.writeHead(400).end(JSON.stringify({ error: { message: 'unknown' } }));
    });
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }
}

const services = new InternalServices();
const stripe = new FakeStripe();

beforeAll(async () => {
  await stripe.start();
  let jwks: () => Promise<{ keys: never[] }> = async () => ({ keys: [] });
  await services.start(() => jwks());
  t = await startApp({
    CLOUD_INTERNAL_URL: services.url,
    ASSISTANT_INTERNAL_URL: services.url,
    CLOUD_PUBLIC_URL: 'https://cloud.nexus.test',
    PAYMENT_PROVIDER: 'stripe',
    STRIPE_API_KEY: 'sk_test_123',
    STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
    STRIPE_API_BASE: stripe.url,
    STRIPE_PRICE_PLUS: 'price_plus',
    STRIPE_PRICE_PRO: 'price_pro',
  });
  jwks = async () => (await t.app.inject({ method: 'GET', url: '/.well-known/jwks.json' })).json();
  tNoPayments = await startApp();
});
afterAll(async () => {
  await t.close();
  await tNoPayments.close();
  services.server.close();
  stripe.server.close();
});

async function signedIn(app: TestApp = t) {
  const email = uniqueEmail();
  const client = new PortalClient(app.app);
  await client.request('POST', '/v1/auth/register', {
    email,
    password: PASSWORD,
    displayName: 'Feature User',
    locale: 'en',
  });
  await client.request('POST', '/v1/auth/verify-email', { token: app.mailbox.token(email) });
  const login = await client.request('POST', '/v1/auth/login', { email, password: PASSWORD });
  return { client, email, accountId: login.json.accountId as string };
}

function stripeEvent(
  event: unknown,
  secret = WEBHOOK_SECRET,
  timestamp = Math.floor(Date.now() / 1000),
) {
  const body = JSON.stringify(event);
  const signature = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
  return t.app.inject({
    method: 'POST',
    url: '/v1/billing/webhooks/stripe',
    payload: body,
    headers: {
      'content-type': 'application/json',
      'stripe-signature': `t=${timestamp},v1=${signature}`,
    },
  });
}

describe('plans and subscriptions', () => {
  it('lists plans with limits', async () => {
    const res = await new PortalClient(t.app).request('GET', '/v1/plans');
    expect(res.json.provider).toBe('stripe');
    expect(res.json.plans.map((p: { id: string }) => p.id)).toEqual([
      'free',
      'plus',
      'pro',
      'business',
    ]);
  });

  it('starts a Stripe checkout and applies signed webhooks to the subscription and tokens', async () => {
    const { client, accountId, email } = await signedIn();
    expect((await client.request('GET', '/v1/me/subscription')).json).toMatchObject({
      plan: 'free',
      status: 'active',
      manageable: false,
    });
    expect((await client.request('POST', '/v1/me/subscription/portal')).json.code).toBe(
      'no_paid_subscription',
    );
    const checkout = await client.request('POST', '/v1/me/subscription/checkout', { plan: 'pro' });
    expect(checkout.json).toEqual({ url: 'https://checkout.stripe.test/cs_1' });
    const sent = stripe.requests.at(-1)!;
    expect(sent.auth).toBe('Bearer sk_test_123');
    expect(Object.fromEntries(sent.form)).toMatchObject({
      mode: 'subscription',
      'line_items[0][price]': 'price_pro',
      client_reference_id: accountId,
      customer_email: email,
      success_url: `${ORIGIN}/subscription?checkout=success`,
    });

    expect(
      (
        await stripeEvent({
          type: 'checkout.session.completed',
          data: {
            object: {
              client_reference_id: accountId,
              customer: 'cus_1',
              subscription: 'sub_1',
              metadata: { plan: 'pro' },
            },
          },
        })
      ).statusCode,
    ).toBe(200);
    expect((await client.request('GET', '/v1/me/subscription')).json).toMatchObject({
      plan: 'pro',
      manageable: true,
    });
    await client.request('POST', '/v1/auth/refresh');
    expect((await client.request('GET', '/v1/me')).json.plan).toBe('pro');
    expect(
      (await client.request('POST', '/v1/me/subscription/checkout', { plan: 'pro' })).json.code,
    ).toBe('plan_already_active');
    expect((await client.request('POST', '/v1/me/subscription/portal')).json.url).toBe(
      'https://billing.stripe.test/bps_1',
    );

    await stripeEvent({
      type: 'customer.subscription.updated',
      data: {
        object: {
          id: 'sub_1',
          customer: 'cus_1',
          status: 'past_due',
          current_period_end: 1893456000,
          items: { data: [{ price: { id: 'price_plus' } }] },
        },
      },
    });
    expect((await client.request('GET', '/v1/me/subscription')).json).toMatchObject({
      plan: 'plus',
      status: 'past_due',
      currentPeriodEnd: '2030-01-01T00:00:00.000Z',
    });
    await stripeEvent({
      type: 'customer.subscription.deleted',
      data: {
        object: {
          id: 'sub_1',
          customer: 'cus_1',
          status: 'canceled',
          metadata: { account_id: accountId },
        },
      },
    });
    expect((await client.request('GET', '/v1/me/subscription')).json).toMatchObject({
      plan: 'free',
      status: 'canceled',
    });
    const types = (await client.request('GET', '/v1/me/audit?limit=100')).json.items.map(
      (e: { type: string }) => e.type,
    );
    expect(types.filter((x: string) => x === 'subscription_changed')).toHaveLength(3);
  });

  it('rejects unsigned, forged and stale webhooks and ignores unrelated events', async () => {
    const event = {
      type: 'checkout.session.completed',
      data: { object: { client_reference_id: 'x', customer: 'c' } },
    };
    expect(
      (
        await t.app.inject({ method: 'POST', url: '/v1/billing/webhooks/stripe', payload: event })
      ).json().code,
    ).toBe('invalid_webhook_signature');
    expect((await stripeEvent(event, 'wrong-secret')).json().code).toBe(
      'invalid_webhook_signature',
    );
    expect(
      (await stripeEvent(event, WEBHOOK_SECRET, Math.floor(Date.now() / 1000) - 3600)).json().code,
    ).toBe('invalid_webhook_signature');
    expect((await stripeEvent({ type: 'invoice.paid', data: { object: {} } })).statusCode).toBe(
      200,
    );
    expect(
      (
        await stripeEvent({
          type: 'customer.subscription.updated',
          data: { object: { id: 's', customer: 'cus_unknown', status: 'active' } },
        })
      ).statusCode,
    ).toBe(200);
  });

  it('reports payments as unavailable without a provider', async () => {
    const { client } = await signedIn(tNoPayments);
    expect((await client.request('GET', '/v1/plans')).json.provider).toBe('none');
    const res = await client.request('POST', '/v1/me/subscription/checkout', { plan: 'plus' });
    expect(res).toMatchObject({ status: 503, json: { code: 'payment_unavailable' } });
    expect(
      (
        await tNoPayments.app.inject({
          method: 'POST',
          url: '/v1/billing/webhooks/stripe',
          payload: {},
        })
      ).statusCode,
    ).toBe(503);
  });
});

describe('avatar', () => {
  function multipart(file: Buffer, filename = 'photo.jpg') {
    const boundary = '----nexus-test';
    const body = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: application/octet-stream\r\n\r\n`,
      ),
      file,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    return { body, headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } };
  }

  it('resizes to 512 px WebP, strips metadata and stores it in Cloud', async () => {
    const { client, accountId } = await signedIn();
    const photo = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: '#7d6fff' },
    })
      .jpeg()
      .withMetadata({ exif: { IFD0: { Copyright: 'secret-gps-owner' } } })
      .toBuffer();
    expect(photo.toString('latin1')).toContain('secret-gps-owner');
    const { body, headers } = multipart(photo);
    const res = await t.app.inject({
      method: 'PUT',
      url: '/v1/me/avatar',
      payload: body,
      headers: { ...headers, authorization: `Bearer ${client.accessToken}` },
    });
    expect(res.json()).toEqual({ avatarFileId: services.fileIds.get(accountId) });
    const stored = services.avatars.get(accountId)!;
    expect(await sharp(stored).metadata()).toMatchObject({
      format: 'webp',
      width: 512,
      height: 512,
    });
    expect(stored.toString('latin1')).not.toContain('secret-gps-owner');
    const redirect = await t.app.inject({ method: 'GET', url: `/v1/avatars/${accountId}` });
    expect(redirect.headers.location).toBe(
      `https://cloud.nexus.test/v1/public/avatars/${accountId}?v=${services.fileIds.get(accountId)}`,
    );
    // Chromium asks with a size segment before the account id.
    const sized = await t.app.inject({ method: 'GET', url: `/v1/avatars/s256-c-ns/${accountId}` });
    expect(sized.statusCode).toBe(302);
    expect(sized.headers.location).toBe(redirect.headers.location);
    expect(
      (await t.app.inject({ method: 'GET', url: `/v1/avatars/../${accountId}` })).statusCode,
    ).not.toBe(302);
    expect(
      (await t.app.inject({ method: 'GET', url: `/v1/avatars/x/${accountId}` })).statusCode,
    ).toBe(422);
    expect((await client.request('DELETE', '/v1/me/avatar')).status).toBe(204);
    expect(services.avatars.has(accountId)).toBe(false);
    expect(
      (await t.app.inject({ method: 'GET', url: `/v1/avatars/${accountId}` })).statusCode,
    ).toBe(404);
  });

  it('rejects non-images, unsupported formats, oversized files and missing files', async () => {
    const { client } = await signedIn();
    const put = (payload: Buffer | string, headers: Record<string, string>) =>
      t.app.inject({
        method: 'PUT',
        url: '/v1/me/avatar',
        payload,
        headers: { ...headers, authorization: `Bearer ${client.accessToken}` },
      });
    const text = multipart(Buffer.from('<script>alert(1)</script>'), 'x.svg');
    expect((await put(text.body, text.headers)).json().errors[0].detail).toBe(
      'File is not a supported image',
    );
    const tiff = multipart(
      await sharp({ create: { width: 10, height: 10, channels: 3, background: '#000' } })
        .tiff()
        .toBuffer(),
    );
    expect((await put(tiff.body, tiff.headers)).json().errors[0].detail).toBe(
      'Use JPEG, PNG, WebP, AVIF or GIF',
    );
    const big = multipart(Buffer.alloc(5 * 1024 * 1024 + 10, 1));
    expect((await put(big.body, big.headers)).json().errors[0].detail).toBe(
      'Image must be at most 5 MB',
    );
    const empty = '------nexus-test--\r\n';
    expect(
      (await put(empty, { 'content-type': 'multipart/form-data; boundary=----nexus-test' })).json()
        .errors[0].detail,
    ).toBe('Attach an image in the "file" field');
  });
});

describe('GDPR export and erasure', () => {
  it('exports account data as JSON attachment', async () => {
    const { client, email } = await signedIn();
    const requested = await client.request('POST', '/v1/me/export');
    expect(requested.json.status).toBe('ready');
    const file = await client.request('GET', `/v1/me/export/${requested.json.id}`);
    expect(file.headers['content-disposition']).toBe(
      'attachment; filename="nexus-account-export.json"',
    );
    expect(file.json).toMatchObject({
      format: 'nexus-account-export/1',
      profile: { email },
      twoFactor: { totpEnabled: false },
      subscription: { plan: 'free' },
      sync: [],
    });
    expect(file.json.auditLog.map((e: { type: string }) => e.type)).toEqual(
      expect.arrayContaining(['account_registered', 'email_verified', 'login_succeeded']),
    );
    expect(file.json.sessions[0].userAgent).toBe('NexusTest/1.0');
    const other = await signedIn();
    expect((await other.client.request('GET', `/v1/me/export/${requested.json.id}`)).status).toBe(
      404,
    );
    t.clock.advance(8 * 24 * 60 * 60 * 1000);
    await client.request('POST', '/v1/auth/refresh');
    expect((await client.request('GET', `/v1/me/export/${requested.json.id}`)).status).toBe(404);
  });

  it('schedules deletion with re-authentication, can cancel, and purges after the grace period', async () => {
    const { client, email, accountId } = await signedIn();
    const second = new PortalClient(t.app);
    await second.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    expect(
      (await client.request('POST', '/v1/me/deletion', { password: 'wrong wrong wrong' })).json
        .code,
    ).toBe('invalid_credentials');
    const scheduled = await client.request('POST', '/v1/me/deletion', { password: PASSWORD });
    expect(scheduled.json.status).toBe('pending_deletion');
    expect(t.mailbox.last(email).subject).toBe('Your Nexus Account will be deleted');
    expect((await second.request('GET', '/v1/me')).json.code).toBe('session_revoked');
    expect(
      (await client.request('POST', '/v1/me/deletion', { password: PASSWORD })).json.code,
    ).toBe('deletion_already_scheduled');
    expect((await client.request('DELETE', '/v1/me/deletion')).json.status).toBe('active');
    expect((await client.request('DELETE', '/v1/me/deletion')).json.code).toBe(
      'deletion_not_scheduled',
    );
    await client.request('POST', '/v1/me/deletion', { password: PASSWORD });

    const { PrivacyService } = await import('../../src/privacy/privacy.service');
    const privacy = t.app.get(PrivacyService);
    expect(await privacy.purgeDue()).toEqual({ purged: 0, failed: 0 });
    t.clock.advance((DELETION_GRACE_DAYS + 1) * 24 * 60 * 60 * 1000);
    services.failDeletes = true;
    expect((await privacy.purgeDue()).failed).toBeGreaterThanOrEqual(1);
    services.failDeletes = false;
    const result = await privacy.purgeDue();
    expect(result.purged).toBeGreaterThanOrEqual(1);
    expect(services.deleted).toEqual(
      expect.arrayContaining([`cloud:${accountId}`, `assistant:${accountId}`]),
    );
    expect(
      (
        await new PortalClient(t.app).request('POST', '/v1/auth/login', {
          email,
          password: PASSWORD,
        })
      ).json.code,
    ).toBe('invalid_credentials');
  });

  it('requires a strong session to delete a password-less account', async () => {
    const { client } = await signedIn();
    await client.request('POST', '/v1/me/password', {
      currentPassword: PASSWORD,
      newPassword: 'another long passphrase',
    });
    const { AccountsService } = await import('../../src/accounts/accounts.service');
    const me = (await client.request('GET', '/v1/me')).json;
    const { accounts } = await import('../../src/database/schema');
    const { DATABASE } = await import('../../src/database/db');
    const { eq } = await import('drizzle-orm');
    await t.app
      .get(DATABASE)
      .update(accounts)
      .set({ passwordHash: null })
      .where(eq(accounts.id, me.id));
    expect(t.app.get(AccountsService)).toBeDefined();
    expect((await client.request('POST', '/v1/me/deletion', {})).json.code).toBe(
      'step_up_required',
    );
  });
});

describe('service tokens for portals (ADR-0023)', () => {
  it('exchanges the portal token for a Cloud or assistant token of the same session', async () => {
    const { client, accountId } = await signedIn();
    const jwks = createLocalJWKSet(
      (await t.app.inject({ method: 'GET', url: '/.well-known/jwks.json' })).json(),
    );
    const portalClaims = (await jwtVerify(client.accessToken!, jwks, { audience: 'account' }))
      .payload;
    const portalToken = client.accessToken!;
    for (const audience of ['cloud', 'assistant'] as const) {
      const res = await client.request('POST', '/v1/auth/service-token', { audience });
      // PortalClient adopts any accessToken it sees; the exchange must not replace the portal's.
      client.accessToken = portalToken;
      expect(res.json).toMatchObject({ audience, expiresIn: 600 });
      const { payload } = await jwtVerify(res.json.accessToken, jwks, { issuer: ORIGIN, audience });
      expect(payload).toMatchObject({
        sub: accountId,
        sid: portalClaims.sid,
        scope: `nexus.${audience}`,
      });
    }
    expect(
      (await client.request('POST', '/v1/auth/service-token', { audience: 'account' })).status,
    ).toBe(422);
    const anonymous = new PortalClient(t.app);
    expect(
      (await anonymous.request('POST', '/v1/auth/service-token', { audience: 'cloud' })).status,
    ).toBe(401);
  });
});
