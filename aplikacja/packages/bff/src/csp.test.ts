import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy } from './csp.js';

describe('contentSecurityPolicy', () => {
  it('allows only the own origin by default', () => {
    const policy = contentSecurityPolicy('abc', false);
    expect(policy).not.toContain('cloudflare');
    expect(policy).toContain("frame-src 'self'");
    expect(policy).toContain("connect-src 'self'");
  });

  it('opens script, frame and connection to the Turnstile widget only on request', () => {
    const policy = contentSecurityPolicy('abc', false, true, { turnstile: true });
    expect(policy).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic' https://challenges.cloudflare.com");
    expect(policy).toContain("frame-src 'self' https://challenges.cloudflare.com");
    expect(policy).toContain("connect-src 'self' https://challenges.cloudflare.com");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("frame-ancestors 'none'");
  });
});
