// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/net-guard.test.ts
// Responsibility:   Implements net-guard.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { assertPublicHttpsUrl, isNonPublicAddress, resolvePublicHost } from './net-guard.js';

describe('isNonPublicAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '::1',
    '::',
    'fe80::1',
    'fd00::1',
    'ff02::1',
    '::ffff:10.0.0.1',
  ])('refuses %s', (address) => {
    expect(isNonPublicAddress(address)).toBe(true);
  });

  it.each(['8.8.8.8', '93.184.216.34', '172.32.0.1', '2606:4700:4700::1111', '::ffff:8.8.8.8'])(
    'accepts %s',
    (address) => {
      expect(isNonPublicAddress(address)).toBe(false);
    },
  );
});

describe('resolvePublicHost', () => {
  it('returns the first public address', async () => {
    expect(await resolvePublicHost('mail.example.pl', async () => ['93.184.216.34', '93.184.216.35'])).toBe(
      '93.184.216.34',
    );
    expect(await resolvePublicHost('93.184.216.34')).toBe('93.184.216.34');
  });

  it('refuses names that resolve into the internal network, even partly', async () => {
    await expect(
      resolvePublicHost('evil.example', async () => ['93.184.216.34', '10.0.0.1']),
    ).rejects.toMatchObject({
      code: 'forbidden-host',
    });
    await expect(resolvePublicHost('127.0.0.1')).rejects.toMatchObject({ code: 'forbidden-host' });
  });

  it('reports a name that does not resolve', async () => {
    await expect(resolvePublicHost('nowhere.example', async () => [])).rejects.toMatchObject({
      code: 'unreachable',
    });
    await expect(
      resolvePublicHost('nowhere.example', async () => {
        throw new Error('ENOTFOUND');
      }),
    ).rejects.toMatchObject({ code: 'unreachable' });
  });
});

describe('assertPublicHttpsUrl', () => {
  const lookup = async () => ['93.184.216.34'];

  it('accepts a plain HTTPS address of a public host', async () => {
    expect((await assertPublicHttpsUrl('https://mail.example.pl/EWS/Exchange.asmx', lookup)).hostname).toBe(
      'mail.example.pl',
    );
  });

  it.each(['http://mail.example.pl/', 'https://user:pass@mail.example.pl/', 'ftp://x', 'not a url'])(
    'refuses %s',
    async (url) => {
      await expect(assertPublicHttpsUrl(url, lookup)).rejects.toMatchObject({ code: 'forbidden-host' });
    },
  );

  it('refuses literal and resolved internal hosts', async () => {
    await expect(assertPublicHttpsUrl('https://[::1]/', lookup)).rejects.toMatchObject({
      code: 'forbidden-host',
    });
    await expect(assertPublicHttpsUrl('https://192.168.0.1/', lookup)).rejects.toMatchObject({
      code: 'forbidden-host',
    });
    await expect(
      assertPublicHttpsUrl('https://intranet.example/', async () => ['10.0.0.9']),
    ).rejects.toMatchObject({
      code: 'forbidden-host',
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
