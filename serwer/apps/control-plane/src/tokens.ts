/** Injection tokens for collaborators that tests replace with doubles. */
export const STALWART = Symbol('STALWART');
export const CLOCK = Symbol('CLOCK');
export const DNS_QUERY = Symbol('DNS_QUERY');

export const ACCESS_TOKEN_VERIFIER = Symbol('ACCESS_TOKEN_VERIFIER');
export const HOME_ACCOUNTS = Symbol('HOME_ACCOUNTS');

export type Clock = () => Date;

export interface AccessTokenCaller {
  subject: string;
  clientId: string;
  scopes: string[];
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
