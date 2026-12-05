// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/service.ts
// Responsibility:   Implements service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Observable } from '../collab/observable.js';
import { autocryptHeader, type KeyDirectoryClient, lookupWkd, parseAutocrypt } from './directory.js';
import type { KeyRing } from './keyring.js';
import { openInlinePgp, type OpenContext, openProtectedMessage } from './open.js';
import {
  pgpCanEncrypt,
  pgpCheckPassphrase,
  pgpGenerate,
  pgpOpenSetupMessage,
  pgpPublicArmor,
  pgpSetupMessage,
  pgpSummary,
  setupPassphrase,
  type SecretKeyInput,
} from './pgp.js';
import { type OutgoingMessage, protectWithPgp, protectWithSmime } from './protect.js';
import { certificatePem, readPkcs12, smimeSummary } from './smime.js';
import { CryptoError, type OpenedContent, type OwnKey, type PeerKey, type Protection, type Protocol } from './types.js';

/**
 * What the screens of the three clients use for end-to-end encryption (ADR-0096): keys of the person, keys of the
 * people they write to, protecting an outgoing message and opening a received one. The passphrase of a key is asked for
 * (through `askPassphrase`) only when a key is needed, and kept in memory until the person locks the keys or the app ends.
 */

export interface CryptoServiceDependencies {
  ring: KeyRing;
  /** Asks the person for the passphrase of a key; null when they cancel. */
  askPassphrase: (key: OwnKey) => Promise<string | null>;
  /** The key directory of the server for publishing; null where it is not offered. */
  directory?: KeyDirectoryClient | null;
  fetch?: typeof fetch;
}

export interface KeysState {
  own: OwnKey[];
  peers: PeerKey[];
  /** Keys whose passphrase is held in memory now. */
  unlocked: string[];
  /** The person agreed to send the public key in ordinary messages (Autocrypt). */
  autocrypt: boolean;
}

export interface RecipientKey {
  email: string;
  /** The public key or certificate, or null when none is known. */
  key: string | null;
  source: PeerKey['source'] | null;
  verified: boolean;
}

const unique = (values: readonly string[]): string[] => [...new Set(values.map((value) => value.toLowerCase()))];

export class CryptoService extends Observable<KeysState> {
  private readonly passphrases = new Map<string, string>();

  constructor(private readonly deps: CryptoServiceDependencies) {
    super({ own: deps.ring.ownKeys(), peers: deps.ring.peers(), unlocked: [], autocrypt: deps.ring.autocrypt() });
  }

  private refresh(): void {
    this.set({
      own: this.deps.ring.ownKeys(),
      peers: this.deps.ring.peers(),
      unlocked: [...this.passphrases.keys()],
      autocrypt: this.deps.ring.autocrypt(),
    });
  }

  /** The passphrase of a key: held in memory, or asked for. Throws `locked` when the person cancels. */
  private async passphraseFor(key: OwnKey): Promise<string> {
    const held = this.passphrases.get(key.id);
    if (held !== undefined) return held;
    const given = await this.deps.askPassphrase(key);
    if (given === null) throw new CryptoError('locked');
    return given;
  }

  /** Remembers a passphrase for the session after it proved right. */
  private remember(key: OwnKey, passphrase: string): void {
    this.passphrases.set(key.id, passphrase);
    this.refresh();
  }

  /** Forgets every passphrase held in memory: the keys are locked again. */
  lock(): void {
    this.passphrases.clear();
    this.refresh();
  }

  // --- keys of the person -------------------------------------------------------------------------------

  /** A new OpenPGP key for an address. The person must still confirm a backup before the key is used. */
  async generate(input: { name: string; email: string; passphrase: string }): Promise<OwnKey> {
    const pair = await pgpGenerate(input);
    const key = await this.deps.ring.addOpenPgp({ privateKey: pair.privateKey, backedUp: false });
    this.remember(key, input.passphrase);
    return key;
  }

  /** The secret key as armor (still protected by its passphrase) for the backup file; the revocation is made apart. */
  async backup(id: string): Promise<string> {
    // Only an OpenPGP key has a text a backup can be restored from; an S/MIME identity stays in its .p12 file.
    this.requireOwn(id, 'openpgp');
    return this.deps.ring.protectedSecret(id);
  }

  confirmBackup(id: string): void {
    this.deps.ring.update(id, { backedUp: true });
    this.refresh();
  }

  /** An Autocrypt Setup Message for the key: its text and the passphrase that opens it on another device. */
  async setupMessage(id: string): Promise<{ message: string; passphrase: string }> {
    const key = this.requireOwn(id, 'openpgp');
    const passphrase = setupPassphrase();
    const message = await pgpSetupMessage(
      { armored: await this.deps.ring.protectedSecret(id), passphrase: await this.passphraseFor(key) },
      passphrase,
    );
    return { message, passphrase };
  }

  /** Takes the key out of an Autocrypt Setup Message of another device. */
  async importSetupMessage(message: string, setup: string, passphrase: string): Promise<OwnKey> {
    const armored = await pgpOpenSetupMessage(message, setup);
    return this.importPgp(armored, passphrase, true);
  }

  /** Imports a secret OpenPGP key (armor) with the passphrase it is protected by. */
  async importPgp(armored: string, passphrase: string, backedUp = true): Promise<OwnKey> {
    // The passphrase must open the key: checked by signing nothing, only by unlocking it.
    await pgpCheckPassphrase({ armored, passphrase });
    const key = await this.deps.ring.addOpenPgp({ privateKey: armored, backedUp });
    this.remember(key, passphrase);
    return key;
  }

  /** Imports an S/MIME identity from a PKCS#12 file; its private key is sealed with `passphrase`. */
  async importSmime(file: Uint8Array, filePassword: string, passphrase: string): Promise<OwnKey> {
    const contents = await readPkcs12(file, filePassword);
    const key = await this.deps.ring.addSmime({ ...contents, passphrase, backedUp: true });
    this.remember(key, passphrase);
    return key;
  }

  /** Publishes an OpenPGP key in the key directory of the server (the web key directory, ADR-0078). */
  async publish(id: string): Promise<void> {
    const key = this.requireOwn(id, 'openpgp');
    if (!this.deps.directory) throw new CryptoError('unsupported', ['directory']);
    for (const email of key.emails) await this.deps.directory.publish(email, key.publicKey);
    this.deps.ring.update(id, { published: true });
    this.refresh();
  }

  async withdraw(id: string): Promise<void> {
    const key = this.requireOwn(id, 'openpgp');
    if (!this.deps.directory) throw new CryptoError('unsupported', ['directory']);
    for (const email of key.emails) await this.deps.directory.withdraw(email);
    this.deps.ring.update(id, { published: false });
    this.refresh();
  }

  makeActive(id: string): void {
    this.deps.ring.update(id, { active: true });
    this.refresh();
  }

  removeOwn(id: string): void {
    this.passphrases.delete(id);
    this.deps.ring.removeOwn(id);
    this.refresh();
  }

  private requireOwn(id: string, protocol?: Protocol): OwnKey {
    const key = this.deps.ring.ownKeys().find((entry) => entry.id === id);
    if (!key || (protocol && key.protocol !== protocol)) throw new CryptoError('no-key');
    return key;
  }

  // --- keys of other people -----------------------------------------------------------------------------

  /** Imports a public key (OpenPGP armor or binary) or a certificate (PEM or DER) of another person. */
  async importPeer(source: string | Uint8Array, email?: string): Promise<PeerKey[]> {
    const text = typeof source === 'string' ? source : null;
    const isCertificate = text ? /BEGIN CERTIFICATE/.test(text) : (source as Uint8Array)[0] === 0x30;
    const protocol: Protocol = isCertificate ? 'smime' : 'openpgp';
    const summary = protocol === 'openpgp' ? await pgpSummary(source) : await smimeSummary(source);
    const addresses = email ? [email] : summary.emails;
    if (addresses.length === 0) throw new CryptoError('invalid-key', ['no-address']);
    const kept: PeerKey[] = [];
    for (const address of addresses) {
      kept.push(
        await this.deps.ring.addPeer({
          email: address,
          // Always the public part in normal form: a pasted secret key must never be kept in this list.
          publicKey: protocol === 'openpgp' ? await pgpPublicArmor(source) : certificatePem(source),
          protocol,
          source: 'imported',
        }),
      );
    }
    this.refresh();
    return kept;
  }

  setVerified(peer: PeerKey, verified: boolean): void {
    this.deps.ring.setVerified(peer, verified);
    this.refresh();
  }

  removePeer(peer: PeerKey): void {
    this.deps.ring.removePeer(peer);
    this.refresh();
  }

  /** Keeps the key a sender offers in the `Autocrypt` header of a message. */
  async noteAutocrypt(header: string | null | undefined, from: string | null): Promise<void> {
    if (!header || !from) return;
    const offered = parseAutocrypt(header, from);
    if (!offered) return;
    try {
      const armored = await pgpPublicArmor(offered.key);
      await this.deps.ring.addPeer({ email: offered.addr, publicKey: armored, protocol: 'openpgp', source: 'autocrypt' });
      this.refresh();
    } catch {
      // A damaged key in a header is ignored; the message itself is still shown.
    }
  }

  // --- recipients and protection ------------------------------------------------------------------------

  /**
   * The key of each address for a protocol: the ring first, then (OpenPGP) the key directory of the address's
   * domain; a key found there is kept. `key` is null for an address nothing is known about.
   */
  async recipientKeys(addresses: readonly string[], protocol: Protocol): Promise<RecipientKey[]> {
    const result: RecipientKey[] = [];
    for (const email of unique(addresses)) {
      // An address the person has a key for (writing to oneself, or a copy to oneself) needs no lookup.
      const mine = this.deps.ring.ownFor(email, protocol);
      if (mine) {
        result.push({ email, key: mine.publicKey, source: null, verified: true });
        continue;
      }
      const known = this.deps.ring.peerFor(email, protocol);
      if (known && (protocol === 'smime' || (await pgpCanEncrypt(known.publicKey)))) {
        result.push({ email, key: known.publicKey, source: known.source, verified: known.verified });
        continue;
      }
      if (protocol === 'openpgp') {
        const found = await lookupWkd(email, this.deps.fetch).catch(() => null);
        // A key served for an address must be issued for that address (a directory answers for the whole domain).
        const issuedFor = found ? (await pgpSummary(found).catch(() => null))?.emails ?? [] : [];
        if (found && issuedFor.includes(email) && (await pgpCanEncrypt(found))) {
          const peer = await this.deps.ring.addPeer({
            email,
            publicKey: await pgpPublicArmor(found),
            protocol: 'openpgp',
            source: 'directory',
          });
          this.refresh();
          result.push({ email, key: peer.publicKey, source: 'directory', verified: false });
          continue;
        }
      }
      result.push({ email, key: null, source: null, verified: false });
    }
    return result;
  }

  setAutocrypt(on: boolean): void {
    this.deps.ring.setAutocrypt(on);
    this.refresh();
  }

  /**
   * The Autocrypt header for an ordinary (not encrypted) message, in one line as `Email/set` takes it. Null unless the
   * person agreed in the settings and has an OpenPGP key for the address.
   */
  async autocryptForPlain(address: string): Promise<string | null> {
    if (!this.deps.ring.autocrypt()) return null;
    const header = await this.autocryptFor(address);
    return header ? header.replace(/\r\n /g, '') : null;
  }

  /** The header that offers the key of the sender to the recipients (Autocrypt); null without an OpenPGP key. */
  async autocryptFor(address: string): Promise<string | null> {
    const key = this.deps.ring.ownFor(address, 'openpgp');
    return key ? autocryptHeader(address, key.publicKey) : null;
  }

  /**
   * The protected message ready to be stored or sent. A draft is protected for the sender alone, so that no plain text
   * of an unfinished message reaches the server.
   */
  async protect(
    message: OutgoingMessage,
    how: Protection,
    input: { sender: string; recipients: readonly string[]; draft: boolean },
  ): Promise<Uint8Array> {
    const own = this.deps.ring.ownFor(input.sender, how.protocol);
    if (!own) throw new CryptoError('no-key');
    if (!own.backedUp) throw new CryptoError('locked', ['backup']);
    const others = input.draft ? [] : await this.recipientKeys(input.recipients, how.protocol);
    const missing = others.filter((entry) => entry.key === null).map((entry) => entry.email);
    if (how.encrypt && missing.length > 0) throw new CryptoError('no-recipient-key', missing);
    // Each key once: the sender is often also among the recipients.
    const keys = [...new Set([...others.flatMap((entry) => (entry.key ? [entry.key] : [])), own.publicKey])];
    if (how.protocol === 'openpgp') {
      let signer: SecretKeyInput | undefined;
      if (how.sign) {
        const passphrase = await this.passphraseFor(own);
        signer = { armored: await this.deps.ring.protectedSecret(own.id), passphrase };
        this.remember(own, passphrase);
      }
      return protectWithPgp(message, how, { recipients: keys, ...(signer ? { signer } : {}) });
    }
    let signer: { certificates: string; privateKey: string } | undefined;
    if (how.sign) {
      const passphrase = await this.passphraseFor(own);
      signer = { certificates: own.publicKey, privateKey: await this.deps.ring.smimePrivateKey(own.id, passphrase) };
      this.remember(own, passphrase);
    }
    return protectWithSmime(message, how, { recipients: keys, ...(signer ? { signer } : {}) });
  }

  // --- opening ------------------------------------------------------------------------------------------

  private openContext(sender: string | null): OpenContext {
    const ring = this.deps.ring;
    return {
      sender,
      pgpSecrets: () =>
        Promise.all(
          ring
            .ownKeys()
            .filter((key) => key.protocol === 'openpgp')
            .map(async (key) => ({
              armored: await ring.protectedSecret(key.id),
              passphrase: async () => {
                const passphrase = await this.passphraseFor(key);
                this.remember(key, passphrase);
                return passphrase;
              },
            })),
        ),
      pgpSigners: () => [
        ...(sender ? ring.peers().filter((peer) => peer.protocol === 'openpgp' && peer.email === sender.toLowerCase()) : []).map(
          (peer) => peer.publicKey,
        ),
        ...ring.ownKeys().filter((key) => key.protocol === 'openpgp').map((key) => key.publicKey),
      ],
      smimeIdentities: async () => {
        const identities: { certificates: string; privateKey: string }[] = [];
        for (const key of ring.ownKeys().filter((entry) => entry.protocol === 'smime')) {
          const passphrase = await this.passphraseFor(key);
          identities.push({ certificates: key.publicKey, privateKey: await ring.smimePrivateKey(key.id, passphrase) });
          this.remember(key, passphrase);
        }
        return identities;
      },
      smimeTrust: (email, fingerprint) => {
        if (!email || !fingerprint) return 'new';
        const mine = ring.ownKeys().some((key) => key.protocol === 'smime' && key.fingerprint === fingerprint);
        const known = ring.peers().filter((peer) => peer.protocol === 'smime' && peer.email === email.toLowerCase());
        if (mine || known.some((peer) => peer.fingerprint === fingerprint)) return 'known';
        return known.length === 0 ? 'new' : 'changed';
      },
      learnedCertificate: (email, certificates) => {
        // Only the certificate of the sender, and only while nothing is known for the address: a message must not
        // replace the certificate our replies are encrypted to.
        if (!sender || email.toLowerCase() !== sender.toLowerCase() || ring.peerFor(email, 'smime')) return;
        void ring.addPeer({ email, publicKey: certificates, protocol: 'smime', source: 'message' }).then(() => {
          this.refresh();
        }, () => undefined);
      },
    };
  }

  /** Opens a received message from its source; null when it is not protected. */
  open(raw: Uint8Array, sender: string | null): Promise<OpenedContent | null> {
    return openProtectedMessage(raw, this.openContext(sender));
  }

  /** Opens OpenPGP armor found in the text of a message. */
  openText(text: string, sender: string | null): Promise<OpenedContent | null> {
    return openInlinePgp(text, this.openContext(sender));
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
