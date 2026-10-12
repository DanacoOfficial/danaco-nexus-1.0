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
import { kv } from './kv';
import { deviceKeySource } from './secure-values';

/**
 * End-to-end encryption on the phone (ADR-0096, ADR-0097). Hermes has no WebCrypto, so `react-native-quick-crypto`
 * provides `crypto.subtle` and `getRandomValues` for the key sealing and for S/MIME. The secret keys are kept in the
 * app storage sealed twice: by the passphrase of the person and by a key of this phone kept in Keychain / Keystore.
 */
let installed = false;

/** Gives Hermes a WebCrypto; called before anything that seals or opens a key or the local copy. */
export function installWebCrypto(): void {
  if (installed) return;
  install();
  useWebCrypto(globalThis.crypto);
  installed = true;
}

type AskPassphrase = (key: OwnKey) => Promise<string | null>;

let ask: AskPassphrase | null = null;

/** The prompt for a passphrase registers itself here while it is mounted. */
export function setPassphraseHandler(handler: AskPassphrase | null): void {
  ask = handler;
}

const services = new Map<string, CryptoService>();

/** The encryption service of a mailbox; the same one for every screen. */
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
