/** Injection tokens for collaborators that tests replace with doubles. */
export const STALWART = Symbol('STALWART');
export const CLOCK = Symbol('CLOCK');
export const DNS_QUERY = Symbol('DNS_QUERY');

export const ACCESS_TOKEN_VERIFIER = Symbol('ACCESS_TOKEN_VERIFIER');

export type Clock = () => Date;

/** Returns the calling client for a valid access token of Nexus Accounts, otherwise null. */
export type AccessTokenVerifier = (token: string) => Promise<string | null>;
