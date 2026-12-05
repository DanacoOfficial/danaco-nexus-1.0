// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-bff/src/client-address.test.ts
// Responsibility:   Implements client-address.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { clientAddress, DEFAULT_PROXY_HOPS, trustedProxyHops } from './client-address.js';

describe('clientAddress', () => {
  it('takes the entry the single trusted proxy appended, not what the client wrote first', () => {
    expect(clientAddress('6.6.6.6, 203.0.113.9', 1)).toBe('203.0.113.9');
    expect(clientAddress('203.0.113.9', 1)).toBe('203.0.113.9');
  });

  it('counts back over every trusted proxy', () => {
    expect(clientAddress('6.6.6.6, 203.0.113.9, 10.0.0.2', 2)).toBe('203.0.113.9');
  });

  it('uses the first entry when fewer proxies than expected answered', () => {
    expect(clientAddress('203.0.113.9', 2)).toBe('203.0.113.9');
  });

  it('knows no address without a trusted proxy or without the header', () => {
    expect(clientAddress('203.0.113.9', 0)).toBe('unknown');
    expect(clientAddress(null, 1)).toBe('unknown');
    expect(clientAddress(' , ', 1)).toBe('unknown');
  });
});

describe('trustedProxyHops', () => {
  it('defaults to the gateway alone', () => {
    expect(trustedProxyHops({})).toBe(DEFAULT_PROXY_HOPS);
    expect(trustedProxyHops({ TRUSTED_PROXY_HOPS: ' ' })).toBe(DEFAULT_PROXY_HOPS);
  });

  it('reads the setting and refuses nonsense', () => {
    expect(trustedProxyHops({ TRUSTED_PROXY_HOPS: '0' })).toBe(0);
    expect(trustedProxyHops({ TRUSTED_PROXY_HOPS: '2' })).toBe(2);
    expect(() => trustedProxyHops({ TRUSTED_PROXY_HOPS: '-1' })).toThrow();
    expect(() => trustedProxyHops({ TRUSTED_PROXY_HOPS: '1.5' })).toThrow();
    expect(() => trustedProxyHops({ TRUSTED_PROXY_HOPS: '9' })).toThrow();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
