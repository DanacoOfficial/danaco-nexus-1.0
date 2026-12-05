// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/runtime.ts
// Responsibility:   Implements runtime.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { fetch as shellFetch } from '@tauri-apps/plugin-http';
import {
  ExternalAccountsApi,
  MailAccount,
  MailTokens,
  NativeAuth,
  OidcClient,
  ServerProxy,
  Session,
} from '@nexus-mail/client-core';

import { desktopEndpoints } from './config.js';
import { shellSecureStore } from './secure-store.js';
import { tauriShell } from './shell.js';

/** Token renewal runs in one window at a time: all windows share one key store and rotating refresh tokens. */
function exclusively<T>(work: () => Promise<T>): Promise<T> {
  return navigator.locks.request('nexus-mail-token-renewal', work);
}

export const endpoints = desktopEndpoints(import.meta.env);

/** HTTP goes through the shell: no CORS in the WebView, and only the hosts the capability allows. */
export const http: typeof fetch = (input, init) => shellFetch(input, init);

export const oidc = new OidcClient(
  {
    issuer: endpoints.issuer,
    clientId: endpoints.clientId,
    redirectUri: endpoints.redirectUri,
    scopes: endpoints.scopes,
    deviceName: 'Nexus Mail na komputer',
  },
  http,
);

const session = new Session(
  shellSecureStore(tauriShell),
  (refreshToken) => oidc.refresh(refreshToken),
  Date.now,
  exclusively,
);

export const auth = new NativeAuth({ oidc, session, openBrowser: tauriShell.openExternal });

const mailTokens = new MailTokens(endpoints.mailTokenUrl, (force) => auth.accessToken(force), http);

/** Accounts at other providers: routes of the control plane, called with the Home token of the person. */
export const externalAccounts = new ExternalAccountsApi(
  endpoints.externalAccountsUrl,
  () => auth.accessToken(false),
  http,
);

/** Calendars published on the web are read by the server (ADR-0077); the shell may reach only the Nexus hosts. */
export const serverProxy = new ServerProxy({
  url: endpoints.proxyUrl,
  token: () => auth.accessToken(false),
  fetch: http,
});

export function openAccount(): Promise<MailAccount> {
  return MailAccount.open(endpoints.sessionUrl, (force) => mailTokens.token(force), http);
}

/** The account without the server, for an app that starts offline on the copy of the last session. */
export function openOfflineAccount(accountId: string): MailAccount {
  return MailAccount.offline(endpoints.sessionUrl, accountId);
}

export function forgetMailToken(): void {
  mailTokens.forget();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
