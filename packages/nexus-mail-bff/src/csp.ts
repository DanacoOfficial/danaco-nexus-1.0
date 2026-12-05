// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-bff/src/csp.ts
// Responsibility:   Implements csp.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Content Security Policy of webmail pages: scripts only with the request nonce, network access
 * only to the webmail's own origin (the BFF proxies JMAP), message bodies only in same-origin
 * frames that carry their own sandboxed policy (ADR-0020), and no embedding by other sites.
 */
export function contentSecurityPolicy(nonce: string, development: boolean, secureOrigin = true): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'nonce-${nonce}'`,
    // React sets `style` attributes (virtualised list positions); attributes cannot carry a nonce.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-src 'self'",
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
