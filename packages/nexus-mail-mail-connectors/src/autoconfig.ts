// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/autoconfig.ts
// Responsibility:   Implements autoconfig.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { resolveMx, resolveSrv } from 'node:dns/promises';
import { assertPublicHttpsUrl, type HostLookup } from './net-guard.js';
import { ConnectorError, type ServerEndpoint } from './types.js';
import { find, findAll, parseXml, textOf, type XmlNode } from './xml.js';

export type DiscoverySource = 'known' | 'autoconfig' | 'ispdb' | 'srv' | 'mx';

export interface DiscoveredSetup {
  source: DiscoverySource;
  /** `guess` entries are derived from a host name pattern and must be confirmed by the person. */
  confidence: 'high' | 'guess';
  kind: 'gmail' | 'microsoft' | 'imap';
  imap: ServerEndpoint | null;
  smtp: ServerEndpoint | null;
  /** Whether the login is the whole address (true) or its local part (false). */
  usernameIsAddress: boolean;
}

export interface DiscoveryDependencies {
  fetch: typeof fetch;
  srv: (name: string) => Promise<{ name: string; port: number }[]>;
  mx: (domain: string) => Promise<{ exchange: string; priority: number }[]>;
  lookup?: HostLookup;
}

export const systemDiscovery: DiscoveryDependencies = {
  fetch: (input, init) => fetch(input, init),
  srv: (name) => resolveSrv(name),
  mx: (domain) => resolveMx(domain),
};

const MAX_CONFIGURATION_BYTES = 64 * 1024;
const REQUEST_TIMEOUT_MS = 6000;
const ADDRESS =
  /^[^\s@<>()[\]\\,;:"]{1,64}@([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+)$/i;

const GMAIL: DiscoveredSetup = {
  source: 'known',
  confidence: 'high',
  kind: 'gmail',
  imap: { host: 'imap.gmail.com', port: 993, security: 'tls' },
  smtp: { host: 'smtp.gmail.com', port: 465, security: 'tls' },
  usernameIsAddress: true,
};

const MICROSOFT: DiscoveredSetup = {
  source: 'known',
  confidence: 'high',
  kind: 'microsoft',
  imap: { host: 'outlook.office365.com', port: 993, security: 'tls' },
  smtp: { host: 'smtp.office365.com', port: 587, security: 'starttls' },
  usernameIsAddress: true,
};

const KNOWN_DOMAINS: Record<string, DiscoveredSetup> = {
  'gmail.com': GMAIL,
  'googlemail.com': GMAIL,
  'outlook.com': MICROSOFT,
  'hotmail.com': MICROSOFT,
  'live.com': MICROSOFT,
  'msn.com': MICROSOFT,
  'outlook.pl': MICROSOFT,
};

const KNOWN_MAIL_EXCHANGERS: [suffix: string, setup: DiscoveredSetup][] = [
  ['.google.com', GMAIL],
  ['.googlemail.com', GMAIL],
  ['.mail.protection.outlook.com', MICROSOFT],
  ['.outlook.com', MICROSOFT],
];

export function domainOf(address: string): string {
  const match = ADDRESS.exec(address.trim());
  if (!match?.[1]) throw new ConnectorError('unsupported', 'The e-mail address is not valid.');
  return match[1].toLowerCase();
}

function endpoint(host: string, port: number, socket: string): ServerEndpoint | null {
  const security =
    socket.toUpperCase() === 'SSL' ? 'tls' : socket.toUpperCase() === 'STARTTLS' ? 'starttls' : null;
  if (!security || !host || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { host: host.toLowerCase(), port, security };
}

function serverOf(
  root: XmlNode,
  tag: 'incomingServer' | 'outgoingServer',
  type: string,
): XmlNode | undefined {
  return findAll(root, tag).find((node) => node.attributes['type'] === type);
}

function endpointOf(server: XmlNode | undefined): ServerEndpoint | null {
  if (!server) return null;
  return endpoint(
    textOf(find(server, 'hostname')),
    Number(textOf(find(server, 'port'))),
    textOf(find(server, 'socketType')),
  );
}

/** Reads a Mozilla autoconfiguration document (config-v1.1); only IMAP and SMTP over TLS are taken. */
export function parseAutoconfig(xml: string, source: DiscoverySource): DiscoveredSetup | null {
  let root: XmlNode;
  try {
    root = parseXml(xml);
  } catch {
    return null;
  }
  const incoming = serverOf(root, 'incomingServer', 'imap');
  const imap = endpointOf(incoming);
  if (!imap) return null;
  const smtp = endpointOf(serverOf(root, 'outgoingServer', 'smtp'));
  const username = textOf(find(incoming, 'username'));
  return {
    source,
    confidence: 'high',
    kind: 'imap',
    imap,
    smtp,
    usernameIsAddress: username !== '%EMAILLOCALPART%',
  };
}

async function fetchConfiguration(
  url: string,
  source: DiscoverySource,
  dependencies: DiscoveryDependencies,
): Promise<DiscoveredSetup | null> {
  try {
    await assertPublicHttpsUrl(url, dependencies.lookup);
    const response = await dependencies.fetch(url, {
      redirect: 'error',
      headers: { accept: 'application/xml, text/xml' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const text = await response.text();
    if (text.length > MAX_CONFIGURATION_BYTES) return null;
    return parseAutoconfig(text, source);
  } catch {
    return null;
  }
}

async function fromSrv(domain: string, dependencies: DiscoveryDependencies): Promise<DiscoveredSetup | null> {
  const lookup = async (service: string, security: 'tls' | 'starttls'): Promise<ServerEndpoint | null> => {
    const records = await dependencies.srv(`${service}._tcp.${domain}`).catch(() => []);
    const record = records.find((entry) => entry.name && entry.name !== '.');
    return record
      ? { host: record.name.toLowerCase().replace(/\.$/, ''), port: record.port, security }
      : null;
  };
  const [imaps, imap, submissions, submission] = await Promise.all([
    lookup('_imaps', 'tls'),
    lookup('_imap', 'starttls'),
    lookup('_submissions', 'tls'),
    lookup('_submission', 'starttls'),
  ]);
  const chosenImap = imaps ?? imap;
  if (!chosenImap) return null;
  return {
    source: 'srv',
    confidence: 'high',
    kind: 'imap',
    imap: chosenImap,
    smtp: submissions ?? submission,
    usernameIsAddress: true,
  };
}

function registrableTail(host: string): string | null {
  const labels = host.toLowerCase().replace(/\.$/, '').split('.');
  return labels.length >= 2 ? labels.slice(-2).join('.') : null;
}

async function fromMx(domain: string, dependencies: DiscoveryDependencies): Promise<DiscoveredSetup | null> {
  const records = await dependencies.mx(domain).catch(() => []);
  const first = [...records].sort((a, b) => a.priority - b.priority)[0];
  if (!first) return null;
  const exchange = first.exchange.toLowerCase().replace(/\.$/, '');
  for (const [suffix, setup] of KNOWN_MAIL_EXCHANGERS) {
    if (exchange.endsWith(suffix)) return { ...setup, source: 'mx' };
  }
  const tail = registrableTail(exchange);
  if (!tail) return null;
  return {
    source: 'mx',
    confidence: 'guess',
    kind: 'imap',
    imap: { host: `imap.${tail}`, port: 993, security: 'tls' },
    smtp: { host: `smtp.${tail}`, port: 465, security: 'tls' },
    usernameIsAddress: true,
  };
}

/**
 * Finds server settings for an address, best first: known providers, the domain's own autoconfig
 * document, the Thunderbird provider database, DNS SRV records (RFC 6186) and the mail exchanger.
 * The sources are asked in parallel; a failing source is skipped.
 */
export async function discoverSetup(
  address: string,
  dependencies: DiscoveryDependencies = systemDiscovery,
): Promise<DiscoveredSetup[]> {
  const domain = domainOf(address);
  const query = encodeURIComponent(address.trim());
  const known = KNOWN_DOMAINS[domain];
  const [own, wellKnown, database, srv, mx] = await Promise.all([
    fetchConfiguration(
      `https://autoconfig.${domain}/mail/config-v1.1.xml?emailaddress=${query}`,
      'autoconfig',
      dependencies,
    ),
    fetchConfiguration(
      `https://${domain}/.well-known/autoconfig/mail/config-v1.1.xml`,
      'autoconfig',
      dependencies,
    ),
    fetchConfiguration(
      `https://autoconfig.thunderbird.net/v1.1/${encodeURIComponent(domain)}`,
      'ispdb',
      dependencies,
    ),
    fromSrv(domain, dependencies),
    fromMx(domain, dependencies),
  ]);
  const seen = new Set<string>();
  const result: DiscoveredSetup[] = [];
  for (const setup of [known, own, wellKnown, database, srv, mx]) {
    if (!setup) continue;
    const key = `${setup.kind}|${setup.imap?.host ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(setup);
  }
  return result;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
