/**
 * Content Security Policy of webmail pages: scripts only with the request nonce, network access
 * only to the webmail's own origin (the BFF proxies JMAP), message bodies only in same-origin
 * frames that carry their own sandboxed policy (ADR-0020), and no embedding by other sites.
 */
export function contentSecurityPolicy(
  nonce: string,
  development: boolean,
  secureOrigin = true,
  options: { turnstile?: boolean } = {},
): string {
  // The Turnstile widget (ADR-0094) loads a script from Cloudflare, shows its challenge in a frame and talks to it.
  const turnstile = options.turnstile === true;
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}${turnstile ? ' https://challenges.cloudflare.com' : ''}`,
    `style-src 'self' 'nonce-${nonce}'`,
    // React sets `style` attributes (virtualised list positions); attributes cannot carry a nonce.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    turnstile ? "connect-src 'self' https://challenges.cloudflare.com" : "connect-src 'self'",
    turnstile ? "frame-src 'self' https://challenges.cloudflare.com" : "frame-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    // Only meaningful on HTTPS; on a plain-HTTP loopback origin it would break every request.
    ...(secureOrigin ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

/** Paths that answer without the page policy: frame documents, the image proxy and the JMAP proxy. */
export function needsPagePolicy(pathname: string): boolean {
  return !/^\/(?:api\/render|api\/image-proxy|bff|_next\/static|_next\/image|favicon\.ico|icons)(?:\/|$)/.test(
    pathname,
  );
}
