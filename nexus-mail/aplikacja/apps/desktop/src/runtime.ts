import { fetch as shellFetch } from '@tauri-apps/plugin-http';
import { MailAccount, MailTokens, NativeAuth, OidcClient, Session } from '@nexus-mail/client-core';

import { desktopEndpoints } from './config.js';
import { shellSecureStore } from './secure-store.js';
import { tauriShell } from './shell.js';

/** Token renewal runs in one window at a time: all windows share one key store and rotating refresh tokens. */
function exclusively<T>(work: () => Promise<T>): Promise<T> {
  return navigator.locks.request('nexus-mail-token-renewal', work);
}

export const endpoints = desktopEndpoints(import.meta.env as Record<string, string | undefined>);

/** HTTP goes through the shell: no CORS in the WebView, and only the hosts the capability allows. */
export const http: typeof fetch = (input, init) => shellFetch(input as string | URL | Request, init);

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

export function openAccount(): Promise<MailAccount> {
  return MailAccount.open(endpoints.sessionUrl, (force) => mailTokens.token(force), http);
}

export function forgetMailToken(): void {
  mailTokens.forget();
}
