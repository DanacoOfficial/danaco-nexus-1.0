import { type ClientEndpoints, clientEndpoints } from '@nexus-mail/client-core';

/** Nexus Home client of the mobile app and its return address (RFC 8252 private-use scheme, `app.json` `scheme`). */
export const MOBILE_IDENTITY = {
  clientId: 'nexus-mail-mobile',
  redirectUri: 'pl.danaco-core.nexus-mail://callback',
} as const;

/** Server addresses from the `EXPO_PUBLIC_*` variables inlined at build time; production by default. */
export function mobileEndpoints(environment: Record<string, string | undefined>): ClientEndpoints {
  return clientEndpoints(
    {
      mailUrl: environment['EXPO_PUBLIC_NEXUS_URL'],
      issuer: environment['EXPO_PUBLIC_NEXUS_ISSUER'],
      mailTokenUrl: environment['EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL'],
      assistantUrl: environment['EXPO_PUBLIC_NEXUS_ASSISTANT_URL'],
    },
    MOBILE_IDENTITY,
    {
      mailUrl: 'EXPO_PUBLIC_NEXUS_URL',
      issuer: 'EXPO_PUBLIC_NEXUS_ISSUER',
      mailTokenUrl: 'EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL',
      assistantUrl: 'EXPO_PUBLIC_NEXUS_ASSISTANT_URL',
    },
  );
}
