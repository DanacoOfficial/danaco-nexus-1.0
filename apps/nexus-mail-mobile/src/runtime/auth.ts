// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/auth.ts
// Responsibility:   Implements auth.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import * as WebBrowser from 'expo-web-browser';
import {
  ExternalAccountsApi,
  MailTokens,
  NativeAuth,
  OidcClient,
  ServerProxy,
  Session,
  signInThroughBrowser,
} from '@nexus-mail/client-core';
import { Platform } from 'react-native';
import { mobileEndpoints } from '../config';
import { expoCryptoSource } from './expo-crypto-source';
import { chunkedSecureStore } from './secure-values';

WebBrowser.maybeCompleteAuthSession();

// Expo inlines only literal `process.env.EXPO_PUBLIC_*` reads; the object as a whole is empty in a build.
const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

export const endpoints = mobileEndpoints({
  EXPO_PUBLIC_NEXUS_URL: text(process.env.EXPO_PUBLIC_NEXUS_URL),
  EXPO_PUBLIC_NEXUS_ISSUER: text(process.env.EXPO_PUBLIC_NEXUS_ISSUER),
  EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL: text(process.env.EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL),
  EXPO_PUBLIC_NEXUS_ASSISTANT_URL: text(process.env.EXPO_PUBLIC_NEXUS_ASSISTANT_URL),
});

export const oidc = new OidcClient(
  {
    issuer: endpoints.issuer,
    clientId: endpoints.clientId,
    redirectUri: endpoints.redirectUri,
    scopes: endpoints.scopes,
    deviceName: Platform.OS === 'ios' ? 'Nexus Mail na iPhone' : 'Nexus Mail na Androida',
  },
  (input, init) => fetch(input, init),
  expoCryptoSource,
);

// Tokens go to Keychain / Android Keystore, bound to this device, in pieces when a value is longer than the store takes.
const session = new Session(chunkedSecureStore(), (refreshToken) => oidc.refresh(refreshToken));

/** Sign-in state of the app; the tokens live in Keychain / Android Keystore. */
export const auth = new NativeAuth({ oidc, session });

export const mailTokens = new MailTokens(endpoints.mailTokenUrl, (force) => auth.accessToken(force));

/** Accounts at other providers: routes of the control plane, called with the Home token of the person. */
export const externalAccounts = new ExternalAccountsApi(
  endpoints.externalAccountsUrl,
  () => auth.accessToken(false),
  (input, init) => fetch(input, init),
);

/** Remote images and calendars on the web come through the server, never straight from their publishers. */
export const serverProxy = new ServerProxy({
  url: endpoints.proxyUrl,
  token: () => auth.accessToken(false),
  fetch: (input, init) => fetch(input, init),
});

/**
 * Signs in; with `register` the browser first shows the registration of Nexus Home (decision 34), which continues to
 * this same sign-in once the account exists, so the app opens on the new account.
 */
export function signIn(options: { register?: boolean } = {}): Promise<void> {
  return signInThroughBrowser(
    auth,
    async (url) => {
      const result = await WebBrowser.openAuthSessionAsync(url, endpoints.redirectUri);
      return result.type === 'success' ? { type: 'success', url: result.url } : { type: 'cancel' };
    },
    options,
  );
}

export function signOut(): Promise<void> {
  mailTokens.forget();
  return auth.signOut();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
