/** Injection tokens for collaborators that tests replace with doubles. */
export const STALWART = Symbol('STALWART');
export const CLOCK = Symbol('CLOCK');
export const DNS_QUERY = Symbol('DNS_QUERY');

export const ACCESS_TOKEN_VERIFIER = Symbol('ACCESS_TOKEN_VERIFIER');

export type Clock = () => Date;

/** Caller of a valid access token of Nexus Accounts: the person (`sub`) and/or the client. */
export interface AccessTokenCaller {
  subject: string | null;
  clientId: string | null;
  scopes: string[];
  /** When the person's Nexus account was created (only in tokens of people). */
  accountCreatedAt?: Date;
}

/** Returns the caller of a valid access token of Nexus Accounts, otherwise null. */
export type AccessTokenVerifier = (token: string) => Promise<AccessTokenCaller | null>;
