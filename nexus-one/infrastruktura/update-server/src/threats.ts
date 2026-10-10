import { createHash } from 'node:crypto';
import { readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';

/**
 * Open threat lists for Nexus One protection (ADR-0044). The browser blocks a listed host and its
 * subdomains, so entries that name a shared platform as a whole are dropped: one phishing page on
 * a hosting service must not block every site of that service.
 */
export const SOURCES = [
  // Malware distribution hosts of abuse.ch URLhaus (CC0).
  'https://urlhaus.abuse.ch/downloads/hostfile/',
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
  return HOST.test(host) ? host : undefined;
}

/** Whether blocking `host` with its subdomains would block a whole shared platform. */
export function coversSharedPlatform(host: string): boolean {
  return SHARED_PLATFORMS.some((platform) => platform === host || platform.endsWith(`.${host}`));
}

/** Merges source lists into one sorted list of unique hosts. */
export function buildThreatList(sources: readonly string[], generated: Date): string {
  const hosts = new Set<string>();
  for (const source of sources) {
    for (const line of source.split('\n')) {
      const host = parseEntry(line);
      if (host && !coversSharedPlatform(host)) hosts.add(host);
    }
  }
  return [
    `# Nexus One threat list, ${generated.toISOString()}, ${hosts.size} hosts`,
    ...[...hosts].sort(),
    '',
  ].join('\n');
}

export const SOURCE_TIMEOUT_MS = 60_000;

/** Downloads every source and writes the merged list atomically. */
export async function updateThreatList(
  path: string,
  fetchImpl: typeof fetch = fetch,
  now: () => Date = () => new Date(),
): Promise<number> {
  const sources = await Promise.all(
    SOURCES.map(async (url) => {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS) });
      if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
      return response.text();
    }),
  );
  const list = buildThreatList(sources, now());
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
