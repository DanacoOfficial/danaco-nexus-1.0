/** Server addresses the app talks to, from `EXPO_PUBLIC_*` variables inlined at build time. */
export interface MobileConfig {
  /** OIDC issuer of Nexus Home, where the person signs in with their Nexus account. */
  issuer: string;
  /** JMAP session resource of the mail server. */
  sessionUrl: string;
  /** Exchange of the Nexus Home token for a token of the mail server (control plane, ADR-0031). */
  mailTokenUrl: string;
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
  const host = (environment.EXPO_PUBLIC_NEXUS_URL ?? DEFAULT_HOST).replace(/\/$/, '');
  return {
    issuer: https(
      'EXPO_PUBLIC_NEXUS_ISSUER',
      environment.EXPO_PUBLIC_NEXUS_ISSUER ?? 'https://danaco-nexus.pl',
    ),
    sessionUrl: https('EXPO_PUBLIC_NEXUS_URL', `${host}/.well-known/jmap`),
    mailTokenUrl: https(
      'EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL',
      environment.EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL ?? `${host}/v1/me/mail-token`,
    ),
    clientId: 'nexus-mail-mobile',
    scopes: ['openid', 'email', 'profile', 'offline_access', 'nexus.mail'],
  };
}
