import { NextRequest } from 'next/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEVICE_COOKIE, deviceKey, newDeviceCookieValue } from './server/device';
import { proxy } from './proxy';

const SESSION_KEY = Buffer.alloc(32, 7);

beforeAll(() => {
  Object.assign(process.env, {
    PUBLIC_URL: 'https://poczta.example.com/ustawienia',
    HOME_ISSUER: 'https://home.example.com',
    HOME_ACCOUNT_URL: 'https://home.example.com/konto',
    CONTROL_PLANE_URL: 'http://127.0.0.1:12080',
    WEBMAIL_URL: 'https://poczta.example.com',
    MAIL_DOMAINS: 'example.com',
    VALKEY_URL: 'redis://127.0.0.1:6379',
    SESSION_KEY: SESSION_KEY.toString('base64'),
  });
});

const request = (path: string, cookie?: string) =>
  new NextRequest(`https://poczta.example.com${path}`, cookie ? { headers: { cookie } } : {});

describe('settings proxy', () => {
  it('gives every page a nonce and a strict content security policy that carry the same nonce', () => {
    const response = proxy(request('/'));
    const policy = response.headers.get('content-security-policy') ?? '';
    const nonce = /'nonce-([^']+)'/.exec(policy)?.[1];
    expect(nonce).toBeTruthy();
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain('upgrade-insecure-requests');
    expect(response.headers.get('x-middleware-request-x-nonce')).toBe(nonce);
  });

  it('uses a new nonce for every request', () => {
    const nonce = (response: Response) => /'nonce-([^']+)'/.exec(response.headers.get('content-security-policy') ?? '')?.[1];
    expect(nonce(proxy(request('/')))).not.toBe(nonce(proxy(request('/'))));
  });

  it('gives a browser without the device cookie a signed one', () => {
    const response = proxy(request('/'));
    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toContain(`${DEVICE_COOKIE}=`);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
  });

  it('gives a new cookie to a browser with a forged or damaged one', () => {
    for (const value of ['abc', `${'0'.repeat(32)}.forged`, 'x.y.z']) {
      expect(proxy(request('/', `${DEVICE_COOKIE}=${value}`)).headers.get('set-cookie')).toContain(
        `${DEVICE_COOKIE}=`,
      );
    }
  });

  it('keeps the genuine device cookie of a browser', () => {
    const genuine = newDeviceCookieValue(deviceKey(SESSION_KEY));
    const response = proxy(request('/', `${DEVICE_COOKIE}=${genuine}`));
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('content-security-policy')).toBeTruthy();
  });

  it('leaves static files and frame routes without the page policy', () => {
    for (const path of ['/_next/static/chunk.js', '/icons/favicon.svg', '/favicon.ico', '/api/render/x']) {
      const response = proxy(request(path));
      expect(response.headers.get('content-security-policy')).toBeNull();
      expect(response.headers.get('set-cookie')).toBeNull();
    }
  });
});
