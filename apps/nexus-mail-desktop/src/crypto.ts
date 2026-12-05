// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/crypto.ts
// Responsibility:   Implements crypto.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  CryptoService,
  deviceVault,
  type KeyDirectoryClient,
  KeyDirectoryClient as Directory,
  KeyRing,
  type MailAccount,
  type OwnKey,
} from '@nexus-mail/client-core';
import { auth, endpoints, http } from './runtime.js';
import { tauriShell } from './shell.js';

/**
 * End-to-end encryption on the desktop (ADR-0096): the secret keys sit in the storage of the app sealed twice (by the
 * passphrase of the person and by a key of this computer that lives in the system key store); keys of other people
 * are looked up by the shell, which fetches only public key directory addresses.
 */

type AskPassphrase = (key: OwnKey) => Promise<string | null>;

let ask: AskPassphrase | null = null;

/** The screen that can ask for a passphrase registers itself here while it is shown. */
export function setPassphraseHandler(handler: AskPassphrase | null): void {
  ask = handler;
}

const vault = deviceVault({
  load: () => tauriShell.secretGet('key-wrap'),
  save: (value) => tauriShell.secretSet('key-wrap', value),
});

/** `fetch` for key directories: the shell does it, so that the webview needs no access to other hosts. */
const directoryFetch: typeof fetch = async (input) => {
  const bytes = await tauriShell.directoryKey(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  return bytes ? new Response(bytes as BodyInit) : new Response(null, { status: 404 });
};

const services = new Map<string, CryptoService>();

/** The encryption service of a mailbox; the same one for every screen of the window. */
export function cryptoService(account: MailAccount): CryptoService {
  const id = account.mail.accountId;
  let service = services.get(id);
  if (!service) {
    const directory: KeyDirectoryClient = new Directory({
      url: endpoints.openpgpKeysUrl,
      token: () => auth.accessToken(false),
      fetch: http,
    });
    service = new CryptoService({
      ring: new KeyRing(localStorage, vault, id),
      askPassphrase: (key) => (ask ? ask(key) : Promise.resolve(null)),
      directory,
      fetch: directoryFetch,
    });
    services.set(id, service);
  }
  return service;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
