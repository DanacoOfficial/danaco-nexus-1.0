import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy } from './csp.js';

describe('contentSecurityPolicy', () => {
  it('allows only the own origin by default', () => {
    const policy = contentSecurityPolicy('abc', false);
    expect(policy).not.toContain('cloudflare');
    expect(policy).toContain("frame-src 'self'");
    expect(policy).toContain("connect-src 'self'");
  });

  it('opens nothing to other origins (the captcha belongs to Nexus Home, ADR-0094 is superseded)', () => {
    const policy = contentSecurityPolicy('abc', false, true);
    expect(policy).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(policy).not.toContain('https://');
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("frame-ancestors 'none'");
  });
});
