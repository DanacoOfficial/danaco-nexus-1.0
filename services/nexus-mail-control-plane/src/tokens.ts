// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/tokens.ts
// Responsibility:   Implements tokens.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Injection tokens for collaborators that tests replace with doubles. */
export const STALWART = Symbol('STALWART');
export const CLOCK = Symbol('CLOCK');
export const DNS_QUERY = Symbol('DNS_QUERY');

export const ACCESS_TOKEN_VERIFIER = Symbol('ACCESS_TOKEN_VERIFIER');
export const HOME_ACCOUNTS = Symbol('HOME_ACCOUNTS');
export const LOGOUT_TOKEN_VERIFIER = Symbol('LOGOUT_TOKEN_VERIFIER');
export const CERTIFICATE_PROBE = Symbol('CERTIFICATE_PROBE');

export type Clock = () => Date;

/** Verified back-channel logout token of Nexus Home; `subject` is null when only one session ended. */
export interface LogoutClaims {
  jti: string;
  subject: string | null;
  /** Identifier of the one Home session that ended (`sid`); null when the token names only the account. */
  sessionId: string | null;
  issuedAt: Date;
}

export type LogoutTokenVerifier = (token: string) => Promise<LogoutClaims | null>;

/** Expiry of the certificate a TLS endpoint presents (implicit TLS). */
export type CertificateProbe = (target: { host: string; port: number; servername: string }) => Promise<Date>;

export interface AccessTokenCaller {
  subject: string;
  clientId: string;
  scopes: string[];
  /** The Home session the token belongs to (`sid`), when Home states it. */
  sessionId?: string | null;
}

export type AccessTokenVerifier = (token: string) => Promise<AccessTokenCaller | null>;

/** Decision of Nexus Home about an account (`/api/dostep`, contract `umowy/konta`). */
export interface HomeAccess {
  subject: string;
  access: boolean;
  reason: 'konto_nieznane' | 'konto_nieaktywne' | null;
  email: string | null;
  name: string | null;
}

export interface HomeAccounts {
  byToken(token: string): Promise<HomeAccess | null>;
  bySubject(subject: string): Promise<HomeAccess>;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
