// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-bff/src/csp.test.ts
// Responsibility:   Implements csp.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
