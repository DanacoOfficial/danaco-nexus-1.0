import { createHmac } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { passwordContextProblem, verifyPassword } from '../../src/auth/password';
import { StripeProvider } from '../../src/billing/stripe.provider';
import { UnavailablePaymentProvider } from '../../src/billing/unavailable.provider';
import { Clock } from '../../src/common/clock';
import { uuidv7 } from '../../src/common/ids';
import { requestMeta } from '../../src/common/request-meta';
import { loadAccountConfig } from '../../src/config';
import { renderMail } from '../../src/mail/mail.service';
import { generateBackupCode, normalizeBackupCode } from '../../src/mfa/totp.service';
import { planLimits, PLANS } from '@nexus/service-kit';

const baseEnv = {
  PORT: '8080',
  NEXUS_REGION: 'eu-central-1',
  DATABASE_URL: 'postgres://u:p@db/nexus',
  VALKEY_URL: 'redis://cache:6379',
  PUBLIC_ORIGIN: 'https://account.nexus.test',
  PORTAL_ORIGIN: 'https://account.nexus.test',
  NEXUS_KEK: `k1:${Buffer.alloc(32).toString('base64')}`,
  CSRF_SECRET: Buffer.alloc(32).toString('base64'),
  SMTP_URL: 'smtp://mail:25',
  MAIL_FROM: 'Nexus <no-reply@nexus.test>',
  WEBAUTHN_RP_ID: 'account.nexus.test',
  CLOUD_INTERNAL_URL: 'http://cloud:8080',
};

describe('configuration', () => {
  it('applies defaults and parses lists', () => {
    const config = loadAccountConfig({
      ...baseEnv,
      NEXUS_KEK_PREVIOUS: 'a:AAAA, b:BBBB',
      WEBAUTHN_ORIGINS: 'https://a.test,https://b.test',
    });
    expect(config.PAYMENT_PROVIDER).toBe('none');
    expect(config.NEXUS_KEK_PREVIOUS).toEqual(['a:AAAA', 'b:BBBB']);
    expect(config.WEBAUTHN_ORIGINS).toEqual(['https://a.test', 'https://b.test']);
    expect(config.SYNC_PORT).toBe(8081);
  });

  it('requires Stripe credentials when Stripe is selected', () => {
    expect(() => loadAccountConfig({ ...baseEnv, PAYMENT_PROVIDER: 'stripe' })).toThrow(
      'PAYMENT_PROVIDER=stripe requires STRIPE_API_KEY and STRIPE_WEBHOOK_SECRET',
    );
    expect(() =>
      loadAccountConfig({ ...baseEnv, PAYMENT_PROVIDER: 'stripe', STRIPE_API_KEY: 'sk' }),
    ).toThrow('STRIPE_WEBHOOK_SECRET');
  });

  it('reads the Sync deletion secret from a mounted file unless the variable is set', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexus-config-'));
    const file = join(dir, 'sync-secret');
    writeFileSync(file, 'from-file-secret-0123456789abcdef\n');
    expect(
      loadAccountConfig({ ...baseEnv, NEXUS_ONE_SYNC_SEKRET_FILE: file }).NEXUS_ONE_SYNC_SEKRET,
    ).toBe('from-file-secret-0123456789abcdef');
    expect(
      loadAccountConfig({
        ...baseEnv,
        NEXUS_ONE_SYNC_SEKRET: 'from-env',
        NEXUS_ONE_SYNC_SEKRET_FILE: file,
      }).NEXUS_ONE_SYNC_SEKRET,
    ).toBe('from-env');
    expect(loadAccountConfig(baseEnv).NEXUS_ONE_SYNC_SEKRET).toBeUndefined();
    const empty = join(dir, 'empty');
    writeFileSync(empty, '\n');
    expect(() => loadAccountConfig({ ...baseEnv, NEXUS_ONE_SYNC_SEKRET_FILE: empty })).toThrow(
      'NEXUS_ONE_SYNC_SEKRET_FILE points to an empty file',
    );
    expect(() =>
      loadAccountConfig({ ...baseEnv, NEXUS_ONE_SYNC_SEKRET_FILE: join(dir, 'missing') }),
    ).toThrow('ENOENT');
  });
});

describe('mail templates', () => {
  const params = {
    name: 'Ada',
    link: 'https://x',
    device: 'Laptop',
    ip: '1.2.3.4',
    time: 'now',
    date: '2026-10-13',
  };
  it.each(['verify_email', 'reset_password', 'new_signin', 'deletion_scheduled'] as const)(
    '%s renders in Polish and English',
    (template) => {
      const pl = renderMail(template, 'pl-PL', params);
      const en = renderMail(template, 'en', params);
      expect(pl.subject).not.toBe(en.subject);
      expect(pl.text).toContain('https://x');
      expect(en.text).toContain('Ada');
      expect(renderMail(template, 'de', params)).toEqual(en);
    },
  );
});

describe('passwords', () => {
  it('flags passwords built from the account context', () => {
    expect(passwordContextProblem('abcd-long-enough', 'ab@x.test', 'Jo')).toBeUndefined();
    expect(passwordContextProblem('grace2026-secure', 'grace@x.test', 'Grace')).toBe(
      'Password must not contain your e-mail address',
    );
    expect(passwordContextProblem('xhopperx-secure-1', 'gh@x.test', 'Grace Hopper')).toBe(
      'Password must not contain your name',
    );
    expect(passwordContextProblem('ababababababab', 'z@x.test', 'Z')).toBe(
      'Password is too repetitive',
    );
    expect(passwordContextProblem('fine-password-1', '@nodomain', 'Z')).toBeUndefined();
  });

  it('verifies against a dummy hash for accounts without a password', async () => {
    expect(await verifyPassword(null, 'anything')).toBe(false);
    expect(await verifyPassword(null, 'again')).toBe(false);
  });
});

describe('small utilities', () => {
  it('generates time-ordered UUIDv7', () => {
    const a = uuidv7(1_700_000_000_000);
    const b = uuidv7(1_700_000_000_001);
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a < b).toBe(true);
    expect(uuidv7()).toHaveLength(36);
  });

  it('reads request metadata with and without a user agent', () => {
    expect(requestMeta({ ip: '1.1.1.1', headers: { 'user-agent': 'UA' } } as never)).toEqual({
      ip: '1.1.1.1',
      userAgent: 'UA',
    });
    expect(requestMeta({ ip: '1.1.1.1', headers: {} } as never)).toEqual({
      ip: '1.1.1.1',
      userAgent: '',
    });
  });

  it('provides wall-clock time', () => {
    expect(Math.abs(new Clock().now().getTime() - Date.now())).toBeLessThan(1000);
  });

  it('formats and normalises backup codes', () => {
    const code = generateBackupCode();
    expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(normalizeBackupCode(code.toLowerCase().replace(/-/g, ' '))).toBe(code);
  });

  it('falls back to the free plan for unknown plans', () => {
    expect(planLimits('enterprise')).toEqual(PLANS.free.limits);
    expect(planLimits('pro').cloudQuotaBytes).toBe(1024 ** 4);
  });
});

describe('payment providers', () => {
  let server: Server;
  let base = '';
  let fail = false;
  beforeAll(async () => {
    server = createServer((req, res) => {
      res.setHeader('content-type', 'application/json');
      if (fail)
        return res.writeHead(402).end(JSON.stringify({ error: { message: 'card_declined' } }));
      res.end(JSON.stringify({ url: `https://stripe.test${req.url}` }));
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => server.close());

  const now = 1_790_000_000_000;
  const provider = () =>
    new StripeProvider({
      apiKey: 'sk',
      webhookSecret: 'whsec',
      prices: { plus: 'price_plus', pro: 'price_pro' },
      apiBase: base,
      now: () => now,
    });
  const signed = (event: unknown, t = Math.floor(now / 1000)) => {
    const body = Buffer.from(JSON.stringify(event));
    return {
      body,
      headers: {
        'stripe-signature': `t=${t},v1=${createHmac('sha256', 'whsec').update(`${t}.${body}`).digest('hex')}`,
      },
    };
  };

  it('creates checkout for existing customers and fails on missing prices or API errors', async () => {
    const request = {
      accountId: 'a',
      email: 'e@x.test',
      plan: 'plus' as const,
      customerId: 'cus_1',
      successUrl: 's',
      cancelUrl: 'c',
    };
    expect((await provider().createCheckout(request)).url).toBe(
      'https://stripe.test/v1/checkout/sessions',
    );
    await expect(provider().createCheckout({ ...request, plan: 'business' })).rejects.toThrow(
      'No Stripe price configured for plan business',
    );
    fail = true;
    await expect(provider().createCheckout(request)).rejects.toThrow(
      'Stripe /v1/checkout/sessions failed',
    );
    fail = false;
    expect(new StripeProvider({ apiKey: 'k', webhookSecret: 'w', prices: {} })).toBeInstanceOf(
      StripeProvider,
    );
  });

  it('maps subscription events', async () => {
    const p = provider();
    const { body, headers } = signed({
      type: 'customer.subscription.updated',
      data: {
        object: {
          id: 'sub',
          customer: 'cus',
          status: 'unpaid',
          items: { data: [{ price: { id: 'unknown' } }] },
        },
      },
    });
    expect(await p.parseWebhook(body, headers)).toEqual({
      customerId: 'cus',
      subscriptionId: 'sub',
      plan: 'free',
      status: 'past_due',
      currentPeriodEnd: null,
    });
    const active = signed({
      type: 'customer.subscription.updated',
      data: {
        object: {
          id: 'sub',
          customer: 'cus',
          status: 'active',
          items: { data: [{ price: { id: 'price_plus' } }] },
        },
      },
    });
    expect((await p.parseWebhook(active.body, active.headers))?.plan).toBe('plus');
    const noItems = signed({
      type: 'customer.subscription.updated',
      data: { object: { id: 'sub', customer: 'cus', status: 'trialing' } },
    });
    expect((await p.parseWebhook(noItems.body, noItems.headers))?.status).toBe('active');
    const checkout = signed({
      type: 'checkout.session.completed',
      data: { object: { client_reference_id: 'acc', customer: 'cus' } },
    });
    expect(await p.parseWebhook(checkout.body, checkout.headers)).toEqual({
      accountId: 'acc',
      customerId: 'cus',
      subscriptionId: null,
      plan: 'free',
      status: 'active',
      currentPeriodEnd: null,
    });
  });

  it('rejects malformed signature headers and payloads', async () => {
    const p = provider();
    expect(() => p.verifySignature(Buffer.from('{}'), undefined)).toThrow(
      'Stale or missing timestamp',
    );
    expect(() =>
      p.verifySignature(Buffer.from('{}'), `t=${Math.floor(now / 1000)},v1=abc`),
    ).toThrow('Signature mismatch');
    const { body, headers } = signed({}, Math.floor(now / 1000));
    expect(() => p.verifySignature(body, headers['stripe-signature'])).not.toThrow();
    await expect(
      p.parseWebhook(body, { 'stripe-signature': [headers['stripe-signature']] }),
    ).rejects.toMatchObject({ code: 'invalid_webhook_payload' });
    const unrelated = signed({ type: 'invoice.paid', data: { object: {} } });
    await expect(p.parseWebhook(unrelated.body, unrelated.headers)).resolves.toBeUndefined();
  });

  it('reports every operation as unavailable without a provider', async () => {
    const none = new UnavailablePaymentProvider();
    await expect(none.createCheckout()).rejects.toMatchObject({
      code: 'payment_unavailable',
      status: 503,
    });
    await expect(none.createPortal()).rejects.toMatchObject({ code: 'payment_unavailable' });
    await expect(none.parseWebhook()).rejects.toMatchObject({ code: 'payment_unavailable' });
  });
});
