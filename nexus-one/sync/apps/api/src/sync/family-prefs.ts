import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { DataType, emptySpecifics } from './data-types.js';

/** Content filter of a child account (ADR-0028, ADR-0033). */
export interface FamilyFilter {
  mode: 'blocklist' | 'allowlist';
  allowedHosts: string[];
  blockedHosts: string[];
}

export interface ManagedPreference {
  name: string;
  /** JSON of the pref value, as PreferenceSpecifics.value carries it. */
  value: string;
}

/** Prefs of nexus/browser/profiles/profile_kind.h the server owns on a child's devices. */
export const FAMILY_PREF_NAMES = [
  'nexus.profile.kind',
  'nexus.family.filter_mode',
  'nexus.family.allowed_hosts',
  'nexus.family.blocked_hosts',
] as const;

export function familyPreferences(filter: FamilyFilter): ManagedPreference[] {
  const values: unknown[] = ['family', filter.mode, filter.allowedHosts, filter.blockedHosts];
  return FAMILY_PREF_NAMES.map((name, i) => ({ name, value: JSON.stringify(values[i]) }));
}

/**
 * Client tag hash of a preference: ClientTagHash::FromUnhashed(PREFERENCES, name), i.e. base64 of
 * SHA-1 over the empty PREFERENCES specifics followed by the pref name.
 */
export function preferenceTagHash(name: string): string {
  return createHash('sha1')
    .update(Buffer.concat([emptySpecifics(DataType.PREFERENCES), Buffer.from(name, 'utf8')]))
    .digest('base64');
}

/**
 * Same rules as NormalizeFilterHost in the browser: web host names only, lower case, no scheme,
 * path or port, no leading "www."; undefined for anything else.
 */
export function normalizeFilterHost(value: string): string | undefined {
  const text = value.trim();
  if (!text) return undefined;
  let url: URL;
  try {
    url = new URL(text.includes('://') ? text : `https://${text}`);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
  let host = url.hostname.toLowerCase();
  if (isIP(host) || host.startsWith('[')) return undefined;
  if (host.startsWith('www.')) host = host.slice(4);
  return host.includes('.') && /^[a-z0-9.-]+$/.test(host) ? host : undefined;
}
