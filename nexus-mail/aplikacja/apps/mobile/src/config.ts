/** Server addresses the app talks to, from `EXPO_PUBLIC_*` variables inlined at build time. */
export interface MobileConfig {
  /** OIDC issuer of Nexus Accounts. */
  issuer: string;
  /** JMAP session resource of the mail server. */
  sessionUrl: string;
  /** Resource indicator (RFC 8707) the access token is issued for, `urn:nexus:mail`. */
  resource: string;
  clientId: string;
  scopes: string[];
}

const DEFAULT_HOST = 'https://mail.nexus.danaco-core.pl';

function https(name: string, value: string): string {
  const url = URL.parse(value);
  // Plain HTTP only for the loopback development stack.
  if (!url || (url.protocol !== 'https:' && url.hostname !== '127.0.0.1' && url.hostname !== '10.0.2.2'))
    throw new Error(`${name} must be an https URL`);
  return value;
}

export function mobileConfig(environment: Record<string, string | undefined>): MobileConfig {
  const host = environment.EXPO_PUBLIC_NEXUS_URL ?? DEFAULT_HOST;
  return {
    issuer: https(
      'EXPO_PUBLIC_NEXUS_ISSUER',
      environment.EXPO_PUBLIC_NEXUS_ISSUER ?? 'https://konto.nexus.danaco-core.pl',
    ),
    sessionUrl: https('EXPO_PUBLIC_NEXUS_URL', `${host.replace(/\/$/, '')}/.well-known/jmap`),
    // Resource indicator of the mail server in Nexus Accounts (RFC 8707), the same for every deployment.
    resource: 'urn:nexus:mail',
    clientId: 'nexus-mobile',
    scopes: ['openid', 'email', 'profile', 'offline_access', 'mail'],
  };
}
