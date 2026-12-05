// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/authentication.test.ts
// Responsibility:   Implements authentication.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { parseAuthenticationResults, senderWarnings } from './authentication.js';

const passing =
  'mail.example.com; spf=pass smtp.mailfrom=anna@example.org (sender ok); dkim=pass header.d=example.org; dmarc=pass header.from=example.org';

describe('Authentication-Results', () => {
  it('reads SPF, DKIM and DMARC of the topmost header only', () => {
    expect(parseAuthenticationResults([passing])).toEqual({ spf: 'pass', dkim: 'pass', dmarc: 'pass' });
    expect(parseAuthenticationResults(['mx; dmarc=pass', 'forged; dmarc=fail'])).toEqual({
      spf: null,
      dkim: null,
      dmarc: 'pass',
    });
  });

  it('ignores comments, unknown methods and results, and missing headers', () => {
    expect(
      parseAuthenticationResults(['mx; spf=PASS (dkim=fail inside a comment); arc=pass; dkim=strange']),
    ).toEqual({
      spf: 'pass',
      dkim: null,
      dmarc: null,
    });
    expect(parseAuthenticationResults(null)).toEqual({ spf: null, dkim: null, dmarc: null });
    expect(parseAuthenticationResults([])).toEqual({ spf: null, dkim: null, dmarc: null });
  });

  it('counts a message as DKIM-verified when one of several signatures verified', () => {
    expect(parseAuthenticationResults(['mx; dkim=pass header.d=a.pl; dkim=fail header.d=b.pl']).dkim).toBe(
      'pass',
    );
    expect(parseAuthenticationResults(['mx; dkim=fail header.d=a.pl; dkim=pass header.d=b.pl']).dkim).toBe(
      'pass',
    );
  });
});

describe('sender warnings', () => {
  const anna = [{ name: 'Anna', email: 'anna@example.org' }];
  const results = (header: string) => parseAuthenticationResults([header]);

  it('stays silent for a verified sender and for mail the server could not judge', () => {
    expect(senderWarnings({ from: anna, replyTo: null, authentication: results(passing) })).toEqual([]);
    expect(
      senderWarnings({ from: anna, replyTo: null, authentication: parseAuthenticationResults(null) }),
    ).toEqual([]);
  });

  it('warns about a failed DMARC, or failed SPF without a verified signature', () => {
    expect(senderWarnings({ from: anna, replyTo: null, authentication: results('mx; dmarc=fail') })).toEqual([
      'dmarc-fail',
    ]);
    expect(
      senderWarnings({ from: anna, replyTo: null, authentication: results('mx; spf=softfail; dkim=none') }),
    ).toEqual(['unauthenticated']);
    expect(
      senderWarnings({ from: anna, replyTo: null, authentication: results('mx; spf=fail; dkim=pass') }),
    ).toEqual([]);
  });

  it('warns about a name that shows another address and a reply-to of another domain', () => {
    const spoof = [{ name: 'szef@firma.pl', email: 'x@zlodziej.example' }];
    expect(senderWarnings({ from: spoof, replyTo: null, authentication: results(passing) })).toEqual([
      'display-name-address',
    ]);
    expect(
      senderWarnings({
        from: [{ name: 'Szef szef@firma.pl', email: 'szef@mail.firma.pl' }],
        replyTo: null,
        authentication: results(passing),
      }),
    ).toEqual([]);
    expect(
      senderWarnings({
        from: anna,
        replyTo: [{ name: null, email: 'ktos@inna.example' }],
        authentication: results(passing),
      }),
    ).toEqual(['reply-to-mismatch']);
    expect(senderWarnings({ from: null, replyTo: null, authentication: results(passing) })).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
