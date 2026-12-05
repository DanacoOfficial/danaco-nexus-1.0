// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/registration.ts
// Responsibility:   Implements registration.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Creating an account from an app (decisions 33 and 34): there is no registration in the apps and no mailbox to create
 * apart from the account. The person is sent to the registration page of Nexus Home, which makes the account (its
 * address `…@nexus.mail.pl` is also the mailbox) and signs them in there; the page then continues to `next`, which is
 * the sign-in request of the app, so the app signs in with the new account without a second login.
 */

/** The longest `next` the registration page of Home takes (characters of the decoded address). */
const MAX_NEXT = 500;

/**
 * The registration address of Home that returns to the sign-in request `authorizationUrl` (the address a sign-in
 * would open). Home takes only a path of its own site as `next`, which the authorization request is.
 */
export function registrationUrl(authorizationUrl: string): string {
  const target = new URL(authorizationUrl);
  const next = `${target.pathname}${target.search}`;
  const page = `${target.origin}/create-account`;
  // A request too long for Home to keep is not cut (that would break the sign-in): the person registers and then
  // signs in from the app as usual.
  return next.length > MAX_NEXT ? page : `${page}?next=${encodeURIComponent(next)}`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
