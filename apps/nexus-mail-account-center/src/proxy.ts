// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/proxy.ts
// Responsibility:   Implements proxy.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type NextRequest, NextResponse } from 'next/server';
import { contentSecurityPolicy, needsPagePolicy } from '@nexus-mail/bff';

/**
 * Per-request nonce and strict CSP for every page (the frame route sets its own, stricter policy). The page
 * loads nothing from other origins: the captcha widget and the device cookie belonged to creating a mailbox,
 * which happens in Nexus Home now (ADR-0105).
 */
export function proxy(request: NextRequest): NextResponse {
  if (!needsPagePolicy(request.nextUrl.pathname)) return NextResponse.next();
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = contentSecurityPolicy(
    nonce,
    process.env.NODE_ENV === 'development',
    (process.env['PUBLIC_URL'] ?? '').startsWith('https://'),
  );
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('content-security-policy', policy);
  return response;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
