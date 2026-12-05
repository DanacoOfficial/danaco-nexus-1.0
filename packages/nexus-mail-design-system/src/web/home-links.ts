// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/home-links.ts
// Responsibility:   Implements home-links.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Anchor of the security section (password, second factor, signed-in devices) on the account page of Nexus Home. */
export const HOME_SECURITY_ANCHOR = 'bezpieczenstwo';

/**
 * The security section of the account page of Nexus Home. Passwords, second factors, passkeys and devices are
 * owned by Nexus Home; the mail portals only point there.
 */
export function homeSecurityUrl(accountUrl: string): string {
  const url = new URL(accountUrl);
  url.hash = HOME_SECURITY_ANCHOR;
  return url.toString();
}

/** Page of Nexus Home where an account is registered; the account is also the person's `@nexus.mail.pl` mailbox. */
export const HOME_REGISTRATION_PATH = '/create-account';

/**
 * The registration page of Nexus Home, on the host of its account page. A mail portal does not create
 * accounts or mailboxes; it sends the person here (ADR-0105).
 */
export function homeRegistrationUrl(accountUrl: string): string {
  return new URL(HOME_REGISTRATION_PATH, accountUrl).toString();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
