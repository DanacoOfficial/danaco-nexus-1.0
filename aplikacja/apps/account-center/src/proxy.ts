import { type NextRequest, NextResponse } from 'next/server';
import { contentSecurityPolicy, needsPagePolicy, readCookie } from '@nexus-mail/bff';
import { withCaptchaPolicy } from './server/captcha';
import { centerConfig } from './server/config';
import { DEVICE_COOKIE, deviceCookieHeader, deviceId, deviceKey } from './server/device';

/**
 * Per-request nonce and strict CSP for every page (the frame route sets its own, stricter policy);
 * a browser without a genuine device cookie is given one.
 */
export function proxy(request: NextRequest): NextResponse {
  if (!needsPagePolicy(request.nextUrl.pathname)) return NextResponse.next();
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = withCaptchaPolicy(
    contentSecurityPolicy(
      nonce,
      process.env.NODE_ENV === 'development',
      (process.env['PUBLIC_URL'] ?? '').startsWith('https://'),
    ),
    centerConfig().CAPTCHA_SITE_KEY,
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
