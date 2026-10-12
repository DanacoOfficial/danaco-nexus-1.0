import { type NextRequest, NextResponse } from 'next/server';
import { contentSecurityPolicy, needsPagePolicy } from '@nexus-mail/bff';

/**
 * Per-request nonce and strict CSP for every page (the frame route sets its own, stricter policy). The page
 * loads nothing from other origins: the captcha widget and the device cookie belonged to creating a mailbox,
 * which happens in Nexus Home now (decisions 33, 34).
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
