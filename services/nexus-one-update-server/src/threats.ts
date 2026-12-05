// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-update-server/src/threats.ts
// Responsibility:   Implements threats.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createHash } from 'node:crypto';
import { readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';

/**
 * Open threat lists for Nexus One protection (ADR-0044). The browser blocks a listed host and its
 * subdomains, so entries that name a shared platform as a whole are dropped: one phishing page on
 * a hosting service must not block every site of that service.
 */
export const SOURCES = [
  // abuse.ch URLhaus (CC0) online hosts via malware-filter: abuse.ch downloads now need an Auth-Key.
  'https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-hosts-online.txt',
  // Active phishing domains of Phishing.Database (MIT).
  'https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-domains-ACTIVE.txt',
] as const;

/** Platforms whose users publish under their names; only exact subdomains may be listed. */
export const SHARED_PLATFORMS = [
  'amazonaws.com',
  'azurewebsites.net',
  'blogspot.com',
  'cloudfront.net',
  'danaco-nexus.pl',
  'docs.google.com',
  'drive.google.com',
  'dropbox.com',
  'firebaseapp.com',
  'github.com',
  'github.io',
  'githubusercontent.com',
  'google.com',
  'herokuapp.com',
  'live.com',
  'microsoft.com',
  'netlify.app',
  'pages.dev',
  'sharepoint.com',
  'sites.google.com',
  'vercel.app',
  'web.app',
  'weebly.com',
  'wixsite.com',
  'wordpress.com',
  'workers.dev',
];

const MAX_HOST_LENGTH = 253;
const HOST = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;

/** Host named by a line of a hosts file, a domain list or a URL list; undefined otherwise. */
export function parseEntry(line: string): string | undefined {
  const text = line.trim();
  if (!text || text.startsWith('#') || text.startsWith('!')) return undefined;
  let candidate = text.split(/\s+/).at(-1)!;
  if (candidate.includes('://')) {
    try {
      candidate = new URL(candidate).hostname;
    } catch {
      return undefined;
    }
  }
  const host = candidate.toLowerCase().replace(/\.$/, '');
  // The length is checked before the pattern, so a long line of a list never reaches the regex.
  return host.length <= MAX_HOST_LENGTH && HOST.test(host) ? host : undefined;
}

/** Whether blocking `host` with its subdomains would block a whole shared platform. */
export function coversSharedPlatform(host: string): boolean {
  return SHARED_PLATFORMS.some((platform) => platform === host || platform.endsWith(`.${host}`));
}

export function parseHostList(text: string): Set<string> {
  const hosts = new Set<string>();
  for (const line of text.split('\n')) {
    const host = parseEntry(line);
    if (host) hosts.add(host);
  }
  return hosts;
}

/** The browser blocks a listed host and its subdomains. */
export function isOnList(listed: ReadonlySet<string>, host: string): boolean {
  const labels = host.split('.');
  for (let start = 0; start < labels.length - 1; start += 1) {
    if (listed.has(labels.slice(start).join('.'))) return true;
  }
  return false;
}

/** Merges sources into one sorted list; `exceptions` (README, "Zgłoszenia błędów") drop exactly those hosts. */
export function buildThreatList(
  sources: readonly string[],
  generated: Date,
  exceptions: ReadonlySet<string> = new Set(),
): string {
  const hosts = new Set<string>();
  for (const source of sources) {
    for (const host of parseHostList(source)) {
      if (!coversSharedPlatform(host) && !exceptions.has(host)) hosts.add(host);
    }
  }
  return [
    `# Nexus One threat list, ${generated.toISOString()}, ${hosts.size} hosts`,
    ...[...hosts].sort(),
    '',
  ].join('\n');
}

export const SOURCE_TIMEOUT_MS = 60_000;

/** No exceptions until the file exists. */
export function readExceptions(path: string | undefined): Set<string> {
  if (!path) return new Set();
  try {
    return parseHostList(readFileSync(path, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Set();
    throw error;
  }
}

function warnToStderr(message: string): void {
  process.stderr.write(`${JSON.stringify({ level: 'warn', msg: message })}\n`);
}

/** Downloads the sources and writes the merged list atomically; a failed source is only warned about. */
export async function updateThreatList(
  path: string,
  fetchImpl: typeof fetch = fetch,
  now: () => Date = () => new Date(),
  exceptionsPath?: string,
  warn: (message: string) => void = warnToStderr,
): Promise<number> {
  const results = await Promise.allSettled(
    SOURCES.map(async (url) => {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS) });
      if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
      return response.text();
    }),
  );
  const sources: string[] = [];
  const failures: string[] = [];
  for (const [index, result] of results.entries()) {
    if (result.status === 'fulfilled') {
      sources.push(result.value);
    } else {
      const reason = result.reason instanceof Error ? result.reason.message : String(result.reason);
      failures.push(reason.startsWith(SOURCES[index]!) ? reason : `${SOURCES[index]}: ${reason}`);
    }
  }
  for (const failure of failures) warn(`threat source skipped: ${failure}`);
  if (sources.length === 0) {
    throw new Error(
      `no threat source answered; keeping the previous list (${failures.join('; ')})`,
    );
  }
  const list = buildThreatList(sources, now(), readExceptions(exceptionsPath));
  const hosts = list.split('\n').length - 2;
  if (hosts === 0) throw new Error('the sources produced an empty list; keeping the previous one');
  writeFileSync(`${path}.tmp`, list);
  renameSync(`${path}.tmp`, path);
  return hosts;
}

export interface ThreatListFile {
  body: Buffer;
  etag: string;
}

/** Reads `path` again only when it changed; undefined when there is no list yet. */
export function threatListReader(path: string): () => ThreatListFile | undefined {
  let cached: { mtime: number; file: ThreatListFile } | undefined;
  return () => {
    let mtime: number;
    try {
      mtime = statSync(path).mtimeMs;
    } catch {
      return undefined;
    }
    if (cached?.mtime !== mtime) {
      const body = readFileSync(path);
      const etag = `"${createHash('sha256').update(body).digest('hex').slice(0, 32)}"`;
      cached = { mtime, file: { body, etag } };
    }
    return cached.file;
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
