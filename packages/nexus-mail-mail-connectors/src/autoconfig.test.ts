// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/autoconfig.test.ts
// Responsibility:   Implements autoconfig.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { type DiscoveryDependencies, discoverSetup, domainOf, parseAutoconfig } from './autoconfig.js';

const CONFIG = `<?xml version="1.0"?>
<clientConfig version="1.1">
  <emailProvider id="example.pl">
    <incomingServer type="pop3"><hostname>pop.example.pl</hostname><port>995</port><socketType>SSL</socketType></incomingServer>
    <incomingServer type="imap">
      <hostname>imap.example.pl</hostname><port>993</port><socketType>SSL</socketType>
      <username>%EMAILLOCALPART%</username><authentication>password-cleartext</authentication>
    </incomingServer>
    <outgoingServer type="smtp">
      <hostname>smtp.example.pl</hostname><port>587</port><socketType>STARTTLS</socketType>
    </outgoingServer>
  </emailProvider>
</clientConfig>`;

const publicLookup = async () => ['93.184.216.34'];

function dependencies(
  overrides: Partial<DiscoveryDependencies> & { documents?: Record<string, string> } = {},
): DiscoveryDependencies {
  const { documents = {}, ...rest } = overrides;
  return {
    fetch: async (url: string | URL | Request) => {
      const text = documents[String(url)];
      return text === undefined ? new Response('', { status: 404 }) : new Response(text);
    },
    srv: async () => [],
    mx: async () => [],
    lookup: publicLookup,
    ...rest,
  };
}

describe('parseAutoconfig', () => {
  it('takes IMAP and SMTP over TLS and the login form', () => {
    expect(parseAutoconfig(CONFIG, 'autoconfig')).toEqual({
      source: 'autoconfig',
      confidence: 'high',
      kind: 'imap',
      imap: { host: 'imap.example.pl', port: 993, security: 'tls' },
      smtp: { host: 'smtp.example.pl', port: 587, security: 'starttls' },
      usernameIsAddress: false,
    });
  });

  it('refuses cleartext servers, missing IMAP and broken documents', () => {
    // Every server in clear text, the IMAP one included (the first `SSL` is the one of POP3).
    expect(parseAutoconfig(CONFIG.replaceAll('SSL', 'plain'), 'autoconfig')).toBeNull();
    expect(parseAutoconfig('<clientConfig/>', 'autoconfig')).toBeNull();
    expect(parseAutoconfig('<clientConfig>', 'autoconfig')).toBeNull();
    expect(parseAutoconfig('<!DOCTYPE x [<!ENTITY a "b">]><x/>', 'autoconfig')).toBeNull();
  });
});

describe('domainOf', () => {
  it('lowercases the domain and rejects malformed addresses', () => {
    expect(domainOf('Ala@Example.PL')).toBe('example.pl');
    expect(() => domainOf('nie-adres')).toThrow('not valid');
    expect(() => domainOf('a@localhost')).toThrow('not valid');
  });
});

describe('discoverSetup', () => {
  it('knows Gmail and Microsoft without asking anyone', async () => {
    const gmail = await discoverSetup('ala@gmail.com', dependencies());
    expect(gmail[0]).toMatchObject({ kind: 'gmail', source: 'known', confidence: 'high' });
    const outlook = await discoverSetup('ala@outlook.com', dependencies());
    expect(outlook[0]).toMatchObject({ kind: 'microsoft' });
  });

  it('prefers the domain autoconfig and falls back to the provider database', async () => {
    const own = await discoverSetup(
      'jan@example.pl',
      dependencies({
        documents: {
          'https://autoconfig.example.pl/mail/config-v1.1.xml?emailaddress=jan%40example.pl': CONFIG,
        },
      }),
    );
    expect(own[0]).toMatchObject({ source: 'autoconfig', imap: { host: 'imap.example.pl' } });
    const database = await discoverSetup(
      'jan@example.pl',
      dependencies({ documents: { 'https://autoconfig.thunderbird.net/v1.1/example.pl': CONFIG } }),
    );
    expect(database[0]).toMatchObject({ source: 'ispdb' });
  });

  it('reads SRV records of RFC 6186 and prefers implicit TLS', async () => {
    const result = await discoverSetup(
      'jan@example.pl',
      dependencies({
        srv: async (name) => {
          if (name === '_imaps._tcp.example.pl') return [{ name: 'Mail.Example.PL.', port: 993 }];
          if (name === '_submission._tcp.example.pl') return [{ name: 'mail.example.pl', port: 587 }];
          if (name === '_imap._tcp.example.pl') return [{ name: '.', port: 0 }];
          throw new Error('NXDOMAIN');
        },
      }),
    );
    expect(result[0]).toMatchObject({
      source: 'srv',
      imap: { host: 'mail.example.pl', port: 993, security: 'tls' },
      smtp: { host: 'mail.example.pl', port: 587, security: 'starttls' },
    });
  });

  it('recognizes hosted providers by the mail exchanger and guesses for unknown ones', async () => {
    const hosted = await discoverSetup(
      'jan@firma.pl',
      dependencies({ mx: async () => [{ exchange: 'firma-pl.mail.protection.outlook.com.', priority: 0 }] }),
    );
    expect(hosted[0]).toMatchObject({ kind: 'microsoft', source: 'mx' });
    const google = await discoverSetup(
      'jan@firma.pl',
      dependencies({ mx: async () => [{ exchange: 'aspmx.l.google.com', priority: 1 }] }),
    );
    expect(google[0]).toMatchObject({ kind: 'gmail' });
    const guess = await discoverSetup(
      'jan@firma.pl',
      dependencies({
        mx: async () => [
          { exchange: 'mx2.hosting.example.net', priority: 20 },
          { exchange: 'mx1.hosting.example.net', priority: 10 },
        ],
      }),
    );
    expect(guess[0]).toMatchObject({
      confidence: 'guess',
      imap: { host: 'imap.example.net' },
      smtp: { host: 'smtp.example.net' },
    });
  });

  it('does not fetch configuration from non-public hosts or oversized documents', async () => {
    const internal = await discoverSetup(
      'jan@example.pl',
      dependencies({
        lookup: async () => ['10.0.0.5'],
        documents: { 'https://autoconfig.thunderbird.net/v1.1/example.pl': CONFIG },
      }),
    );
    expect(internal).toEqual([]);
    const huge = await discoverSetup(
      'jan@example.pl',
      dependencies({
        documents: { 'https://autoconfig.thunderbird.net/v1.1/example.pl': `${CONFIG}${' '.repeat(70_000)}` },
      }),
    );
    expect(huge).toEqual([]);
  });

  it('survives failing sources and returns each setup once', async () => {
    const result = await discoverSetup('ala@gmail.com', {
      fetch: async () => {
        throw new Error('offline');
      },
      srv: async () => {
        throw new Error('timeout');
      },
      mx: async () => [{ exchange: 'gmail-smtp-in.l.google.com', priority: 5 }],
      lookup: publicLookup,
    });
    expect(result).toHaveLength(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
