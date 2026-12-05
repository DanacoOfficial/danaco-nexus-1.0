// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/proxy.test.ts
// Responsibility:   Implements proxy.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { NextRequest } from 'next/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { proxy } from './proxy';

beforeAll(() => {
  Object.assign(process.env, {
    PUBLIC_URL: 'https://poczta.example.com/ustawienia',
    HOME_ISSUER: 'https://home.example.com',
    HOME_ACCOUNT_URL: 'https://home.example.com/account',
    CONTROL_PLANE_URL: 'http://127.0.0.1:12080',
    WEBMAIL_URL: 'https://poczta.example.com',
    MAIL_DOMAINS: 'example.com',
    VALKEY_URL: 'redis://127.0.0.1:6379',
    SESSION_KEY: Buffer.alloc(32, 7).toString('base64'),
  });
});

const request = (path: string) => new NextRequest(`https://poczta.example.com${path}`);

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

  it('opens no other origin: the captcha widget belongs to the registration in Nexus Home', () => {
    const policy = proxy(request('/')).headers.get('content-security-policy') ?? '';
    expect(policy).not.toContain('cloudflare');
    expect(policy).toContain("frame-src 'self'");
    expect(policy).toContain("connect-src 'self'");
  });

  it('uses a new nonce for every request', () => {
    const nonce = (response: Response) => /'nonce-([^']+)'/.exec(response.headers.get('content-security-policy') ?? '')?.[1];
    expect(nonce(proxy(request('/')))).not.toBe(nonce(proxy(request('/'))));
  });

  it('sets no device cookie: there is no per-browser count of created mailboxes any more', () => {
    expect(proxy(request('/')).headers.get('set-cookie')).toBeNull();
  });

  it('leaves static files and frame routes without the page policy', () => {
    for (const path of ['/_next/static/chunk.js', '/icons/favicon.svg', '/favicon.ico', '/api/render/x']) {
      const response = proxy(request(path));
      expect(response.headers.get('content-security-policy')).toBeNull();
      expect(response.headers.get('set-cookie')).toBeNull();
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
