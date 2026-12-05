// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/pgp.ts
// Responsibility:   Implements pgp.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type * as OpenPgp from 'openpgp';
import { keepPacketListOnConcat } from './packet-list.js';
import { CryptoError, type KeySummary } from './types.js';

/** openpgp.js is large: it is loaded on the first use of a key. */
let library: Promise<typeof OpenPgp> | null = null;
const loadOpenPgp = (): Promise<typeof OpenPgp> =>
  (library ??= import('openpgp').then((openpgp) => {
    keepPacketListOnConcat(openpgp.PacketList);
    return openpgp;
  }));

/** OpenPGP on openpgp.js: armored keys; a secret key stays under its passphrase, unlocked for one operation. */

export interface SecretKeyInput {
  armored: string;
  /** The passphrase, or a function that asks for it: it runs only for a key that is really needed. */
  passphrase: string | (() => Promise<string>);
}

const passphraseOf = (secret: SecretKeyInput): Promise<string> =>
  typeof secret.passphrase === 'string' ? Promise.resolve(secret.passphrase) : secret.passphrase();

export interface PgpSignatureResult {
  /** Hex key ID of the signing key. */
  keyId: string;
  valid: boolean;
  /** The signature could not be checked because none of the given keys made it (not the same as a broken signature). */
  unknownKey?: boolean;
}

function addressesOf(userIds: readonly string[]): string[] {
  return userIds.flatMap((userId) => {
    const match = /<([^<>\s]+@[^<>\s]+)>/.exec(userId) ?? /^([^<>\s]+@[^<>\s]+)$/.exec(userId.trim());
    return match?.[1] ? [match[1].toLowerCase()] : [];
  });
}

function algorithmName(key: OpenPgp.Key): string {
  const info = key.getAlgorithmInfo();
  const bits = info.bits ? ` ${String(info.bits)}` : '';
  return `${info.algorithm}${info.curve ? ` ${info.curve}` : bits}`;
}

/** What a key is: addresses, owner, validity, strength. Throws `invalid-key` when the text is not a key. */
export async function pgpSummary(armoredOrBinary: string | Uint8Array): Promise<KeySummary & { hasSecret: boolean }> {
  const key = await readAnyKey(armoredOrBinary);
  const userIds = key.getUserIDs();
  const expires = await key.getExpirationTime().catch(() => null);
  return {
    protocol: 'openpgp',
    fingerprint: key.getFingerprint().toLowerCase(),
    emails: addressesOf(userIds),
    name: userIds[0]?.replace(/\s*<[^>]*>\s*$/, '') ?? '',
    created: key.getCreationTime().toISOString(),
    expires: expires instanceof Date ? expires.toISOString() : null,
    algorithm: algorithmName(key),
    hasSecret: key.isPrivate(),
  };
}

async function readAnyKey(source: string | Uint8Array): Promise<OpenPgp.Key> {
  const openpgp = await loadOpenPgp();
  try {
    if (typeof source === 'string') {
      const text = source.trim();
      return /PRIVATE KEY BLOCK/.test(text)
        ? await openpgp.readPrivateKey({ armoredKey: text })
        : await openpgp.readKey({ armoredKey: text });
    }
    return await openpgp.readKey({ binaryKey: source });
  } catch {
    throw new CryptoError('invalid-key');
  }
}

/** A new key pair for an address (curve25519, valid for two years, protected by the passphrase). */
export async function pgpGenerate(input: {
  name: string;
  email: string;
  passphrase: string;
}): Promise<{ privateKey: string; publicKey: string; revocationCertificate: string }> {
  const openpgp = await loadOpenPgp();
  if (input.passphrase.length < 8) throw new CryptoError('wrong-passphrase', ['short']);
  const generated = await openpgp.generateKey({
    type: 'curve25519',
    userIDs: [{ name: input.name, email: input.email }],
    passphrase: input.passphrase,
    keyExpirationTime: 2 * 365 * 24 * 3600,
    format: 'armored',
  });
  return {
    privateKey: generated.privateKey,
    publicKey: generated.publicKey,
    revocationCertificate: generated.revocationCertificate,
  };
}

/** The public key of a key text, as armor; a secret key is cut down to its public part. */
export async function pgpPublicArmor(source: string | Uint8Array): Promise<string> {
  const key = await readAnyKey(source);
  return key.toPublic().armor();
}

/** Binary public key, the form the key directory and the Autocrypt header carry. */
export async function pgpPublicBinary(source: string | Uint8Array): Promise<Uint8Array> {
  const key = await readAnyKey(source);
  return key.toPublic().write();
}

/** Changes the passphrase of a secret key. */
export async function pgpChangePassphrase(secret: SecretKeyInput, passphrase: string): Promise<string> {
  const openpgp = await loadOpenPgp();
  const unlocked = await unlock(secret);
  return (await openpgp.encryptKey({ privateKey: unlocked, passphrase })).armor();
}

/** Throws `wrong-passphrase` when the passphrase does not open the secret key. */
export async function pgpCheckPassphrase(secret: SecretKeyInput): Promise<void> {
  await unlock(secret);
}

async function unlock(secret: SecretKeyInput): Promise<OpenPgp.PrivateKey> {
  const openpgp = await loadOpenPgp();
  let key: OpenPgp.PrivateKey;
  try {
    key = await openpgp.readPrivateKey({ armoredKey: secret.armored });
  } catch {
    throw new CryptoError('invalid-key');
  }
  try {
    return await openpgp.decryptKey({ privateKey: key, passphrase: await passphraseOf(secret) });
  } catch (error) {
    // A person who cancelled the question is not a person who typed it wrong.
    if (error instanceof CryptoError) throw error;
    throw new CryptoError('wrong-passphrase');
  }
}

/** Encrypts bytes to the recipients' public keys; with `sign` also signs with the given secret key. */
export async function pgpEncrypt(input: {
  data: Uint8Array;
  recipients: readonly string[];
  sign?: SecretKeyInput;
}): Promise<string> {
  const openpgp = await loadOpenPgp();
  if (input.recipients.length === 0) throw new CryptoError('no-recipient-key');
  const encryptionKeys = await Promise.all(input.recipients.map((armoredKey) => readPublic(armoredKey)));
  const signingKeys = input.sign ? await unlock(input.sign) : undefined;
  const message = await openpgp.createMessage({ binary: input.data });
  // With `format: 'armored'` the library returns the text of the message.
  return (await openpgp.encrypt({
    message,
    encryptionKeys,
    ...(signingKeys ? { signingKeys } : {}),
    format: 'armored',
  })) as string;
}

async function readPublic(armoredKey: string): Promise<OpenPgp.PublicKey> {
  const openpgp = await loadOpenPgp();
  try {
    return (await openpgp.readKey({ armoredKey })).toPublic();
  } catch {
    throw new CryptoError('invalid-key');
  }
}

async function collect(results: readonly OpenPgp.VerifyMessageResult['signatures'][number][]): Promise<PgpSignatureResult[]> {
  return Promise.all(
    results.map(async (result) => {
      try {
        await result.verified;
        return { keyId: result.keyID.toHex(), valid: true };
      } catch (error) {
        // openpgp.js says "Could not find signing key" when the key that made the signature was not given.
        const unknownKey = error instanceof Error && /could not find signing key/i.test(error.message);
        return { keyId: result.keyID.toHex(), valid: false, ...(unknownKey ? { unknownKey: true } : {}) };
      }
    }),
  );
}

/** Decrypts with the given secret keys and checks the signatures against the given public keys. */
export async function pgpDecrypt(input: {
  armored: string;
  secrets: readonly SecretKeyInput[];
  verifyWith: readonly string[];
}): Promise<{ data: Uint8Array; signatures: PgpSignatureResult[] }> {
  const openpgp = await loadOpenPgp();
  if (input.secrets.length === 0) throw new CryptoError('no-key');
  let message: OpenPgp.Message<string>;
  try {
    message = await openpgp.readMessage({ armoredMessage: input.armored });
  } catch {
    throw new CryptoError('damaged');
  }
  const wanted = new Set(message.getEncryptionKeyIDs().map((id) => id.toHex()));
  const decryptionKeys: OpenPgp.PrivateKey[] = [];
  let wrongPassphrase = false;
  for (const secret of input.secrets) {
    let candidate: OpenPgp.PrivateKey;
    try {
      candidate = await openpgp.readPrivateKey({ armoredKey: secret.armored });
    } catch {
      continue;
    }
    const mine = candidate.getKeyIDs().some((id) => wanted.has(id.toHex()));
    if (!mine) continue;
    try {
      decryptionKeys.push(await openpgp.decryptKey({ privateKey: candidate, passphrase: await passphraseOf(secret) }));
    } catch (error) {
      if (error instanceof CryptoError) throw error;
      wrongPassphrase = true;
    }
  }
  if (decryptionKeys.length === 0) throw new CryptoError(wrongPassphrase ? 'wrong-passphrase' : 'not-for-me');
  const verificationKeys = await Promise.all(input.verifyWith.map((armoredKey) => readPublic(armoredKey)));
  try {
    const decrypted = await openpgp.decrypt({
      message,
      decryptionKeys,
      verificationKeys,
      format: 'binary',
    });
    return { data: decrypted.data as Uint8Array, signatures: await collect(decrypted.signatures) };
  } catch {
    throw new CryptoError('damaged');
  }
}

/** A detached signature (armored) over bytes, the second part of a `multipart/signed` message (RFC 3156). */
export async function pgpSignDetached(data: Uint8Array, secret: SecretKeyInput): Promise<string> {
  const openpgp = await loadOpenPgp();
  const signingKeys = await unlock(secret);
  const message = await openpgp.createMessage({ binary: data });
  return (await openpgp.sign({ message, signingKeys, detached: true, format: 'armored' })) as string;
}

/**
 * The `micalg` parameter of a PGP/MIME message (RFC 3156): `pgp-` and the name of the hash the signature really used,
 * read from the signature itself, because the library takes the hash from the preferences of the key.
 */
export async function pgpMicalg(armoredSignature: string): Promise<string> {
  const openpgp = await loadOpenPgp();
  try {
    const signature = await openpgp.readSignature({ armoredSignature });
    const packet = signature.packets[0] as unknown as { hashAlgorithm?: number } | undefined;
    if (packet?.hashAlgorithm === undefined) return 'pgp-sha256';
    // The packet gives the hash as a number; the library names it from its own table.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-enum-assignment
    return `pgp-${openpgp.enums.read(openpgp.enums.hash, packet.hashAlgorithm)}`;
  } catch {
    return 'pgp-sha256';
  }
}

/** Checks a detached signature over bytes against the public keys that were given. */
export async function pgpVerifyDetached(input: {
  data: Uint8Array;
  signature: string;
  keys: readonly string[];
}): Promise<PgpSignatureResult[]> {
  const openpgp = await loadOpenPgp();
  let signature: OpenPgp.Signature;
  try {
    signature = await openpgp.readSignature({ armoredSignature: input.signature });
  } catch {
    throw new CryptoError('damaged');
  }
  const verificationKeys = await Promise.all(input.keys.map((armoredKey) => readPublic(armoredKey)));
  const message = await openpgp.createMessage({ binary: input.data });
  const verified = await openpgp.verify({ message, signature, verificationKeys, format: 'binary' });
  return collect(verified.signatures);
}

/** A clear-signed text (`-----BEGIN PGP SIGNED MESSAGE-----`): the text and whether the signature holds. */
export async function pgpVerifyCleartext(
  cleartext: string,
  keys: readonly string[],
): Promise<{ text: string; signatures: PgpSignatureResult[] }> {
  const openpgp = await loadOpenPgp();
  let message: OpenPgp.CleartextMessage;
  try {
    message = await openpgp.readCleartextMessage({ cleartextMessage: cleartext });
  } catch {
    throw new CryptoError('damaged');
  }
  const verificationKeys = await Promise.all(keys.map((armoredKey) => readPublic(armoredKey)));
  const verified = await openpgp.verify({ message, verificationKeys });
  return { text: verified.data, signatures: await collect(verified.signatures) };
}

/** Key IDs (hex) of the keys a message is encrypted to, to find out which of the person's keys opens it. */
export async function pgpRecipientKeyIds(armored: string): Promise<string[]> {
  const openpgp = await loadOpenPgp();
  try {
    return (await openpgp.readMessage({ armoredMessage: armored })).getEncryptionKeyIDs().map((id) => id.toHex());
  } catch {
    throw new CryptoError('damaged');
  }
}

/** Hex key IDs of a key and its subkeys, to match a message to a key. */
export async function pgpKeyIds(source: string | Uint8Array): Promise<string[]> {
  return (await readAnyKey(source)).getKeyIDs().map((id) => id.toHex());
}

/** Whether the public key can still encrypt (not expired, not revoked, has an encryption subkey). */
export async function pgpCanEncrypt(source: string | Uint8Array): Promise<boolean> {
  try {
    const key = await readAnyKey(source);
    await key.getEncryptionKey();
    return !(await key.isRevoked());
  } catch {
    return false;
  }
}

/**
 * The key for the Autocrypt header (Autocrypt Level 1): the binary public key, base64, without line breaks'
 * folding, so that the caller folds the header itself.
 */
export async function pgpAutocryptKeydata(source: string | Uint8Array): Promise<string> {
  const binary = await pgpPublicBinary(source);
  let text = '';
  for (const byte of binary) text += String.fromCharCode(byte);
  return btoa(text);
}

/** Makes the 36-digit passphrase of an Autocrypt Setup Message (`numeric9x4`, groups of four digits). */
export function setupPassphrase(random: (size: number) => Uint8Array = (size) => crypto.getRandomValues(new Uint8Array(size))): string {
  const digits: string[] = [];
  while (digits.length < 36) {
    const [value = 0] = new Uint16Array(random(2).buffer.slice(0, 2));
    // Rejection sampling keeps every digit equally likely.
    if (value < 60000) digits.push(String(value % 10));
  }
  return Array.from({ length: 9 }, (_, group) => digits.slice(group * 4, group * 4 + 4).join('')).join('-');
}

/** Autocrypt Setup Message body: the secret key encrypted to the setup passphrase, for another device. */
export async function pgpSetupMessage(secret: SecretKeyInput, setup: string): Promise<string> {
  const openpgp = await loadOpenPgp();
  const key = await openpgp.readPrivateKey({ armoredKey: secret.armored });
  const inner = key.armor();
  const message = await openpgp.createMessage({ text: inner });
  const armored = (await openpgp.encrypt({ message, passwords: [setup], format: 'armored' })) as string;
  return armored.replace(
    '-----BEGIN PGP MESSAGE-----',
    `-----BEGIN PGP MESSAGE-----\nPassphrase-Format: numeric9x4\nPassphrase-Begin: ${setup.slice(0, 2)}`,
  );
}

/** Takes the secret key out of an Autocrypt Setup Message with its setup passphrase. */
export async function pgpOpenSetupMessage(armored: string, setup: string): Promise<string> {
  const openpgp = await loadOpenPgp();
  try {
    const message = await openpgp.readMessage({ armoredMessage: armored });
    const decrypted = await openpgp.decrypt({ message, passwords: [setup.replace(/\s/g, '')] });
    const text = String(decrypted.data);
    const start = text.indexOf('-----BEGIN PGP PRIVATE ' + 'KEY BLOCK-----');
    if (start < 0) throw new CryptoError('damaged');
    return text.slice(start);
  } catch (error) {
    if (error instanceof CryptoError) throw error;
    throw new CryptoError('wrong-passphrase');
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
