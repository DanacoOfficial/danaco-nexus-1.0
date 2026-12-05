// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/home/home-logout.ts
// Responsibility:   Implements home-logout.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Keys of the Valkey records that carry a back-channel logout of Nexus Home (OpenID Connect
 * Back-Channel Logout 1.0, accounts contract `przyjmijWylogowanieZaplecza`) from the Account API,
 * which receives it, to Sync, which checks every Home access token against them.
 */

/** Home sessions (`sid`) that ended: their access tokens are refused. */
export const HOME_LOGOUT_SID_PREFIX = 'home-logout:sid:';
/** Home accounts (`sub`) signed out everywhere: the value is the `iat` (seconds) of the logout. */
export const HOME_LOGOUT_SUB_PREFIX = 'home-logout:sub:';
/** `jti` of logout tokens already accepted, so one token works once. */
export const HOME_LOGOUT_JTI_PREFIX = 'home-logout:jti:';

/** An access token of Home lives 15 minutes; the record outlives it by a minute. */
export const HOME_LOGOUT_TTL_SECONDS = 16 * 60;
/** Logout tokens are kept for replay protection longer than any sane retry window. */
export const HOME_LOGOUT_JTI_TTL_SECONDS = 24 * 60 * 60;

/** The part of Valkey that the check of access tokens needs. */
export interface LogoutRecords {
  get(key: string): Promise<string | null>;
}

/** Whether Home ended the session of this access token, or signed its owner out after it was issued. */
export async function endedAtHome(
  records: LogoutRecords,
  claims: { sub?: unknown; sid?: unknown; iat?: unknown },
): Promise<boolean> {
  if (
    typeof claims.sid === 'string' &&
    (await records.get(`${HOME_LOGOUT_SID_PREFIX}${claims.sid}`))
  )
    return true;
  if (typeof claims.sub !== 'string') return false;
  const since = Number(await records.get(`${HOME_LOGOUT_SUB_PREFIX}${claims.sub.toLowerCase()}`));
  return (
    Number.isFinite(since) && since > 0 && typeof claims.iat === 'number' && claims.iat <= since
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
