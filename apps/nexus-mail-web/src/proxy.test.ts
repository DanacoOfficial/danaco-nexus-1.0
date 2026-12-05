// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/proxy.test.ts
// Responsibility:   Implements proxy.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { proxy } from './proxy';

const request = (path: string) => new NextRequest(`https://poczta.example.com${path}`);
const policyOf = (response: Response) => response.headers.get('content-security-policy') ?? '';
const nonceOf = (response: Response) => /'nonce-([^']+)'/.exec(policyOf(response))?.[1];

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('webmail proxy', () => {
  it('gives every page a nonce and a strict content security policy that carry the same nonce', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('PUBLIC_URL', 'https://poczta.example.com');
    const response = proxy(request('/'));
    const policy = policyOf(response);
    expect(nonceOf(response)).toBeTruthy();
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain('upgrade-insecure-requests');
    expect(policy).not.toContain("'unsafe-eval'");
    expect(response.headers.get('x-middleware-request-x-nonce')).toBe(nonceOf(response));
  });

  it('uses a new nonce for every request', () => {
    expect(nonceOf(proxy(request('/')))).not.toBe(nonceOf(proxy(request('/'))));
  });

  it('allows eval only in development and upgrades requests only on an HTTPS origin', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('PUBLIC_URL', 'http://127.0.0.1:3000');
    const policy = policyOf(proxy(request('/')));
    expect(policy).toContain("'unsafe-eval'");
    expect(policy).not.toContain('upgrade-insecure-requests');
    vi.stubEnv('PUBLIC_URL', undefined);
    expect(policyOf(proxy(request('/')))).not.toContain('upgrade-insecure-requests');
  });

  it('leaves frame documents, the image and JMAP proxies and static files without the page policy', () => {
    for (const path of ['/api/render/x', '/api/image-proxy', '/bff/jmap', '/_next/static/chunk.js', '/icons/a.svg']) {
      expect(proxy(request(path)).headers.get('content-security-policy')).toBeNull();
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
