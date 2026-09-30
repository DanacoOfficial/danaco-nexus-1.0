import { describe, expect, it } from 'vitest';
import type { AppConfig } from '../config/config.js';
import { CaptchaService } from './captcha.service.js';

function service(provider: AppConfig['CAPTCHA_PROVIDER'], answer: () => Promise<Response>) {
  const calls: { url: string; body: string }[] = [];
  const fetchImpl = ((url: string, init: RequestInit) => {
    calls.push({ url, body: String(init.body) });
    return answer();
  }) as unknown as typeof fetch;
  const config = { CAPTCHA_PROVIDER: provider, CAPTCHA_SECRET: 'top-secret' } as AppConfig;
  return { captcha: new CaptchaService(config, fetchImpl), calls };
}

describe('captcha verification', () => {
  it('skips verification for the none provider', async () => {
    const { captcha, calls } = service('none', () => Promise.reject(new Error('unused')));
    await captcha.verify(undefined, '192.0.2.1');
    expect(calls).toHaveLength(0);
  });

  it('posts the token, secret and client address to the provider', async () => {
    const { captcha, calls } = service('hcaptcha', () => Promise.resolve(Response.json({ success: true })));
    await captcha.verify('token-1', '192.0.2.1');
    expect(calls[0]?.url).toBe('https://api.hcaptcha.com/siteverify');
    expect(calls[0]?.body).toBe('secret=top-secret&response=token-1&remoteip=192.0.2.1');
  });

  it.each([
    ['missing token', undefined, () => Promise.resolve(Response.json({ success: true }))],
    ['rejected token', 't', () => Promise.resolve(Response.json({ success: false }))],
    ['provider error', 't', () => Promise.resolve(new Response('down', { status: 503 }))],
    ['network failure', 't', () => Promise.reject(new Error('timeout'))],
  ])('fails on %s', async (_case, token, answer) => {
    const { captcha } = service('turnstile', answer);
    await expect(captcha.verify(token, '192.0.2.1')).rejects.toMatchObject({ code: 'captcha_failed' });
  });

  it('sends an empty secret when none is configured', async () => {
    const calls: string[] = [];
    const captcha = new CaptchaService(
      { CAPTCHA_PROVIDER: 'turnstile' } as AppConfig,
      ((_url: string, init: RequestInit) => {
        calls.push(String(init.body));
        return Promise.resolve(Response.json({ success: true }));
      }) as unknown as typeof fetch,
    );
    await captcha.verify('t', '192.0.2.1');
    expect(calls[0]).toContain('secret=&');
  });
});
