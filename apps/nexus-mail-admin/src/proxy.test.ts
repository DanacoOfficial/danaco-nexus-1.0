// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/proxy.test.ts
// Responsibility:   Implements proxy.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { proxy } from './proxy';

const request = (path: string) => new NextRequest(`https://poczta.example.com${path}`);
const nonceOf = (response: Response) =>
  /'nonce-([^']+)'/.exec(response.headers.get('content-security-policy') ?? '')?.[1];

describe('portal proxy', () => {
  it('gives every page a nonce and a strict content security policy that carry the same nonce', () => {
    const response = proxy(request('/'));
    const policy = response.headers.get('content-security-policy') ?? '';
    expect(nonceOf(response)).toBeTruthy();
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(response.headers.get('x-middleware-request-x-nonce')).toBe(nonceOf(response));
  });

  it('uses a new nonce for every request', () => {
    expect(nonceOf(proxy(request('/')))).not.toBe(nonceOf(proxy(request('/'))));
  });

  it('leaves static files and frame routes without the page policy', () => {
    for (const path of ['/_next/static/chunk.js', '/icons/favicon.svg', '/favicon.ico', '/api/render/x']) {
      expect(proxy(request(path)).headers.get('content-security-policy')).toBeNull();
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
