import { type NextRequest, NextResponse } from 'next/server';
import { contentSecurityPolicy, needsPagePolicy, readCookie } from '@nexus-mail/bff';
import { centerConfig } from './server/config';
import { DEVICE_COOKIE, deviceCookieHeader, deviceId, deviceKey } from './server/device';

/**
 * Per-request nonce and strict CSP for every page (the frame route sets its own, stricter policy);
 * a browser without a genuine device cookie is given one.
 */
export function proxy(request: NextRequest): NextResponse {
  if (!needsPagePolicy(request.nextUrl.pathname)) return NextResponse.next();
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  // The widget needs Cloudflare's origin on every page: whether a captcha is required is known to the platform
  // at run time (`GET /v1/me/captcha`, ADR-0094), not to this proxy.
  const policy = contentSecurityPolicy(
    nonce,
    process.env.NODE_ENV === 'development',
    (process.env['PUBLIC_URL'] ?? '').startsWith('https://'),
    { turnstile: true },
  );
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('content-security-policy', policy);
  const key = deviceKey(Buffer.from(centerConfig().SESSION_KEY, 'base64'));
  if (!deviceId(key, readCookie(request.headers.get('cookie'), DEVICE_COOKIE))) {
    response.headers.append('set-cookie', deviceCookieHeader(key));
  }
  return response;
}
