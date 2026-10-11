/** Server addresses and the OIDC client identity of a native client (desktop or mobile). */
export interface ClientEndpoints {
  /** OIDC issuer of Nexus Home, where the person signs in with their Nexus account. */
  issuer: string;
  /** JMAP session resource of the mail server. */
  sessionUrl: string;
  /** Exchange of the Nexus Home token for a token of the mail server (control plane, ADR-0031). */
  mailTokenUrl: string;
  /** Base URL of the assistant service (`POST {assistantUrl}/{task}`, ADR-0024). */
  assistantUrl: string;
  clientId: string;
  redirectUri: string;
  scopes: string[];
}

/** What differs between the native clients: their registered Nexus Home client and return address. */
export interface ClientIdentity {
  clientId: string;
  redirectUri: string;
}

/** Overrides read from the build environment of an app; every field is optional. */
export interface EndpointSettings {
  /** Origin of the mail server; the session, token and assistant addresses derive from it. */
  mailUrl?: string | undefined;
  issuer?: string | undefined;
  mailTokenUrl?: string | undefined;
  assistantUrl?: string | undefined;
}

export const DEFAULT_MAIL_URL = 'https://mail.nexus.danaco-core.pl';
export const DEFAULT_ISSUER = 'https://danaco-nexus.pl';
export const HOME_SCOPES = ['openid', 'email', 'profile', 'offline_access', 'nexus.mail', 'nexus.assistant'];

/** Hosts of the development stack that may be reached over plain HTTP (the Android emulator maps the host to 10.0.2.2). */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '10.0.2.2']);

function secureUrl(name: string, value: string): string {
  const url = URL.parse(value);
  if (!url || (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname))))
    throw new Error(`${name} must be an https URL`);
  return value;
}

export function clientEndpoints(
  settings: EndpointSettings,
  identity: ClientIdentity,
  names: Readonly<Record<keyof EndpointSettings, string>> = {
    mailUrl: 'mailUrl',
    issuer: 'issuer',
    mailTokenUrl: 'mailTokenUrl',
    assistantUrl: 'assistantUrl',
  },
): ClientEndpoints {
  const host = secureUrl(names.mailUrl, settings.mailUrl ?? DEFAULT_MAIL_URL).replace(/\/+$/, '');
  return {
    issuer: secureUrl(names.issuer, settings.issuer ?? DEFAULT_ISSUER).replace(/\/+$/, ''),
    sessionUrl: `${host}/.well-known/jmap`,
    mailTokenUrl: secureUrl(names.mailTokenUrl, settings.mailTokenUrl ?? `${host}/v1/me/mail-token`),
    assistantUrl: secureUrl(names.assistantUrl, settings.assistantUrl ?? `${host}/v1/assistant`).replace(
      /\/+$/,
      '',
    ),
    clientId: identity.clientId,
    redirectUri: identity.redirectUri,
    scopes: [...HOME_SCOPES],
  };
}
