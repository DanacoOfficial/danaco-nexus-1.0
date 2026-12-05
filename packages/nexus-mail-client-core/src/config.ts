// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/config.ts
// Responsibility:   Implements config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Server addresses and the OIDC client identity of a native client (desktop or mobile). */
export interface ClientEndpoints {
  /** OIDC issuer of Nexus Home, where the person signs in with their Nexus account. */
  issuer: string;
  /** JMAP session resource of the mail server. */
  sessionUrl: string;
  /** Exchange of the Nexus Home token for a token of the mail server (control plane, ADR-0031). */
  mailTokenUrl: string;
  /** Accounts at other providers (control plane `/v1/me/external-accounts`, ADR-0070), with the Home token of the person. */
  externalAccountsUrl: string;
  /** Key directory of the person in the control plane (ADR-0078): `PUT`, `GET`, `DELETE` on `…/openpgp-keys/{address}`. */
  openpgpKeysUrl: string;
  /** Remote images and calendars fetched by the server for the person (control plane `/v1/me/proxy`, ADR-0077). */
  proxyUrl: string;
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

export const DEFAULT_MAIL_URL = 'https://mail.danaco-nexus.pl';
export const DEFAULT_ISSUER = 'https://danaco-nexus.pl';
export const HOME_SCOPES = ['openid', 'email', 'profile', 'offline_access', 'nexus.mail', 'nexus.assistant'];

/** Hosts of the development stack that may be reached over plain HTTP (the Android emulator maps the host to 10.0.2.2). */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '10.0.2.2']);

export function isDevelopmentUrl(value: string): boolean {
  const url = URL.parse(value);
  return url?.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname);
}

function secureUrl(name: string, value: string): string {
  if (URL.parse(value)?.protocol !== 'https:' && !isDevelopmentUrl(value))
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
  const mailTokenUrl = secureUrl(names.mailTokenUrl, settings.mailTokenUrl ?? `${host}/v1/me/mail-token`);
  return {
    issuer: secureUrl(names.issuer, settings.issuer ?? DEFAULT_ISSUER).replace(/\/+$/, ''),
    sessionUrl: `${host}/.well-known/jmap`,
    mailTokenUrl,
    // The person-level routes of the control plane share one prefix, so the token address leads to the others.
    externalAccountsUrl: mailTokenUrl.replace(/\/mail-token\/?$/, '/external-accounts'),
    openpgpKeysUrl: mailTokenUrl.replace(/\/mail-token\/?$/, '/openpgp-keys'),
    proxyUrl: mailTokenUrl.replace(/\/mail-token\/?$/, '/proxy'),
    assistantUrl: secureUrl(names.assistantUrl, settings.assistantUrl ?? `${host}/v1/assistant`).replace(
      /\/+$/,
      '',
    ),
    clientId: identity.clientId,
    redirectUri: identity.redirectUri,
    scopes: [...HOME_SCOPES],
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
