// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mailboxes/address-policy.ts
// Responsibility:   Implements address-policy.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Rules for addresses users may claim. Only a conservative subset of RFC 5321 dot-atoms is accepted
 * (lowercase letters, digits, `.`, `-`, `_`), which keeps every address typeable, unambiguous and
 * safe in IMAP folder paths, URLs and logs.
 */

export type AddressRejection =
  | 'too-short'
  | 'too-long'
  | 'invalid-characters'
  | 'invalid-dots'
  | 'reserved'
  | 'confusable'
  | 'numeric-only';

export const MIN_LOCAL_PART = 3;
/** RFC 5321 allows 64 octets; 40 keeps addresses readable and leaves room for subaddress tags. */
export const MAX_LOCAL_PART = 40;

/** Role accounts (RFC 2142), security contacts and names that impersonate the platform. */
export const RESERVED_LOCAL_PARTS: ReadonlySet<string> = new Set([
  'abuse',
  'admin',
  'administrator',
  'hostmaster',
  'postmaster',
  'webmaster',
  'security',
  'noc',
  'root',
  'sysadmin',
  'support',
  'help',
  'info',
  'noreply',
  'no-reply',
  'donotreply',
  'do-not-reply',
  'mailer-daemon',
  'daemon',
  'bounce',
  'bounces',
  'dmarc',
  'tlsrpt',
  'mta-sts',
  'autoconfig',
  'autodiscover',
  'billing',
  'payments',
  'legal',
  'privacy',
  'gdpr',
  'rodo',
  'compliance',
  'sales',
  'marketing',
  'press',
  'jobs',
  'careers',
  'contact',
  'kontakt',
  'biuro',
  'office',
  'team',
  'staff',
  'system',
  'service',
  'services',
  'account',
  'accounts',
  'verify',
  'verification',
  'login',
  'signin',
  'password',
  'reset',
  'recovery',
  'notifications',
  'alerts',
  'status',
  'www',
  'mail',
  'email',
  'smtp',
  'imap',
  'pop',
  'pop3',
  'jmap',
  'caldav',
  'carddav',
  'ftp',
  'api',
  'test',
  'owner',
  'nexus',
  'nexusmail',
  'nexus-mail',
  'danaco',
  'danaco-nexus',
  'danaconexus',
  'copilot',
  'assistant',
]);

/**
 * Characters that render alike in common UI fonts are folded to one skeleton, so `rn`/`m`,
 * `0`/`o`, `1`/`l`/`i` and separators cannot be used to imitate an existing or reserved address.
 */
export function confusableSkeleton(localPart: string): string {
  return localPart
    .toLowerCase()
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w')
    .replace(/cl/g, 'd')
    .replace(/[0]/g, 'o')
    .replace(/[1il|]/g, 'l')
    .replace(/5/g, 's')
    .replace(/[._-]/g, '');
}

const ALLOWED = /^[a-z0-9._-]+$/;

export function normalizeLocalPart(localPart: string): string {
  return localPart.normalize('NFKC').trim().toLowerCase();
}

/** Returns why a local part cannot be claimed, or null when it is acceptable. */
export function checkLocalPart(raw: string): AddressRejection | null {
  const localPart = normalizeLocalPart(raw);
  if (localPart.length < MIN_LOCAL_PART) return 'too-short';
  if (localPart.length > MAX_LOCAL_PART) return 'too-long';
  if (!ALLOWED.test(localPart)) return 'invalid-characters';
  if (/^[._-]|[._-]$|[._-]{2}/.test(localPart)) return 'invalid-dots';
  if (/^[0-9._-]+$/.test(localPart)) return 'numeric-only';
  if (RESERVED_LOCAL_PARTS.has(localPart)) return 'reserved';
  const skeleton = confusableSkeleton(localPart);
  for (const reserved of RESERVED_LOCAL_PARTS) {
    if (confusableSkeleton(reserved) === skeleton) return 'confusable';
  }
  return null;
}

export const REJECTION_MESSAGES: Record<AddressRejection, string> = {
  'too-short': `The name must have at least ${MIN_LOCAL_PART} characters.`,
  'too-long': `The name must have at most ${MAX_LOCAL_PART} characters.`,
  'invalid-characters': 'Only lowercase letters, digits, dots, hyphens and underscores are allowed.',
  'invalid-dots': 'Dots, hyphens and underscores cannot start or end the name or follow each other.',
  reserved: 'This name is reserved.',
  confusable: 'This name looks like a reserved name.',
  'numeric-only': 'The name must contain a letter.',
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
