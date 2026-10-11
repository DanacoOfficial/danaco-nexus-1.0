import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHarness, type Harness, userToken } from '../test-support/harness.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());
const as = { authorization: `Bearer ${userToken('konto-jan')}` };
const body = { localPart: 'jan', domain: 'example.com' };

afterEach(async () => {
  vi.unstubAllGlobals();
  await h.app.close();
});

function stubSiteverify(answer: unknown, ok = true) {
  const calls: URLSearchParams[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, init: { body: URLSearchParams }) => {
      calls.push(init.body);
      return Promise.resolve({ ok, json: () => Promise.resolve(answer) });
    }),
  );
  return calls;
}

describe('captcha off', () => {
  it('says so and leaves mailbox creation as it was', async () => {
    h = await createHarness();
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    const settings = await api().get('/v1/me/captcha').set(as).expect(200);
    expect(settings.body).toEqual({ required: false, provider: null, siteKey: null });
    await api().post('/v1/me/mailboxes').set(as).send(body).expect(201);
  });
});

describe('captcha on', () => {
  async function start(): Promise<void> {
    h = await createHarness({ TURNSTILE_SECRET_KEY: 's'.repeat(32), TURNSTILE_SITE_KEY: '0x4AAAA-site' });
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
  }

  it('names the provider and the public site key for the widget', async () => {
    await start();
    const settings = await api().get('/v1/me/captcha').set(as).expect(200);
    expect(settings.body).toEqual({ required: true, provider: 'turnstile', siteKey: '0x4AAAA-site' });
    await api().get('/v1/me/captcha').expect(401);
  });

  it('creates the mailbox only with a token the provider accepts, and sends the secret to the provider only', async () => {
    await start();
    const missing = await api().post('/v1/me/mailboxes').set(as).send(body).expect(400);
    expect(missing.body.type).toContain('captcha-required');

    const rejected = stubSiteverify({ success: false });
    const failed = await api()
      .post('/v1/me/mailboxes')
      .set(as)
      .send({ ...body, captchaToken: 'bad' })
      .expect(400);
    expect(failed.body.type).toContain('captcha-failed');
    expect(rejected[0]?.get('response')).toBe('bad');

    const accepted = stubSiteverify({ success: true });
    await api()
      .post('/v1/me/mailboxes')
      .set(as)
      .send({ ...body, captchaToken: 'good' })
      .expect(201);
    expect(accepted[0]?.get('secret')).toBe('s'.repeat(32));
  });

  it('refuses when the verification service does not answer', async () => {
    await start();
    stubSiteverify({}, false);
    const response = await api()
      .post('/v1/me/mailboxes')
      .set(as)
      .send({ ...body, captchaToken: 'good' })
      .expect(503);
    expect(response.body.type).toContain('captcha-unavailable');
  });
});
