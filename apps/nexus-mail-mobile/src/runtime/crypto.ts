// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/crypto.ts
// Responsibility:   Implements crypto.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { install } from 'react-native-quick-crypto';
import {
  CryptoService,
  deviceVault,
  KeyDirectoryClient,
  KeyRing,
  type MailAccount,
  type OwnKey,
  useWebCrypto,
} from '@nexus-mail/client-core';
import { auth, endpoints } from './auth';
import { allowBinaryBlobParts } from './binary-blob';
import { kv } from './kv';
import { deviceKeySource } from './secure-values';

/** End-to-end encryption on the phone (ADR-0096, ADR-0097). */
let installed = false;

/** WebCrypto and byte Blobs for Hermes, before any key or the local copy is used. */
export function installWebCrypto(): void {
  if (installed) return;
  install();
  allowBinaryBlobParts();
  useWebCrypto(globalThis.crypto);
  installed = true;
}

type AskPassphrase = (key: OwnKey) => Promise<string | null>;

let ask: AskPassphrase | null = null;

/** The mounted passphrase prompt. */
export function setPassphraseHandler(handler: AskPassphrase | null): void {
  ask = handler;
}

const services = new Map<string, CryptoService>();

/** One encryption service per mailbox. */
export function cryptoService(account: MailAccount): CryptoService {
  const id = account.mail.accountId;
  let service = services.get(id);
  if (!service) {
    installWebCrypto();
    service = new CryptoService({
      ring: new KeyRing(kv, deviceVault(deviceKeySource), id),
      askPassphrase: (key) => (ask ? ask(key) : Promise.resolve(null)),
      directory: new KeyDirectoryClient({
        url: endpoints.openpgpKeysUrl,
        token: () => auth.accessToken(false),
        fetch: (input, init) => fetch(input, init),
      }),
      fetch: (input, init) => fetch(input, init),
    });
    services.set(id, service);
  }
  return service;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
