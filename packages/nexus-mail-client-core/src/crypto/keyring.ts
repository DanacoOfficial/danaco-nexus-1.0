// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/keyring.ts
// Responsibility:   Implements keyring.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { KeyValueStorage } from '../offline/account-data.js';
import { pgpPublicArmor, pgpSummary } from './pgp.js';
import { certificatePem, smimeSummary } from './smime.js';
import { CryptoError, type KeySummary, type OwnKey, type PeerKey, type PeerSource, type Protocol } from './types.js';
import { openWithPassphrase, sealWithPassphrase, type KeyVault } from './vault.js';

/**
 * The keys of one mailbox on this device: the person's own key pairs (secret part sealed) and the public keys and
 * certificates of the people they write to. Only the sealed secret is sensitive; everything else is public material.
 */

interface Stored {
  own: OwnKey[];
  peers: PeerKey[];
  /** The person agreed to send the public key in the `Autocrypt` header of ordinary messages. */
  autocrypt?: boolean;
}

const newId = (): string => crypto.randomUUID();

/** Keys that arrived by themselves (headers, directories, signatures) are kept up to this many; the oldest go first. */
const AUTOMATIC_PEERS = 500;

/** The list without the oldest automatic keys beyond the limit; keys the person imported or checked always stay. */
function pruned(peers: PeerKey[]): PeerKey[] {
  const automatic = peers.filter((peer) => peer.source !== 'imported' && !peer.verified);
  if (automatic.length <= AUTOMATIC_PEERS) return peers;
  const drop = new Set(
    [...automatic].sort((a, b) => a.seenAt.localeCompare(b.seenAt)).slice(0, automatic.length - AUTOMATIC_PEERS),
  );
  return peers.filter((peer) => !drop.has(peer));
}

export class KeyRing {
  private readonly storageKey: string;

  constructor(
    private readonly storage: KeyValueStorage,
    private readonly vault: KeyVault,
    accountId: string,
  ) {
    this.storageKey = `nexus-mail.crypto.${accountId}`;
  }

  private read(): Stored {
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Stored>;
        return { own: parsed.own ?? [], peers: parsed.peers ?? [], autocrypt: parsed.autocrypt === true };
      }
    } catch {
      // A damaged record is treated as an empty ring; the keys can be imported again from their backups.
    }
    return { own: [], peers: [] };
  }

  private write(value: Stored): void {
    this.storage.setItem(this.storageKey, JSON.stringify(value));
  }

  ownKeys(): OwnKey[] {
    return this.read().own;
  }

  peers(): PeerKey[] {
    return this.read().peers;
  }

  /** The key of the person for an address: the active one of the protocol that has the address. */
  ownFor(email: string, protocol: Protocol): OwnKey | null {
    const wanted = email.toLowerCase();
    const candidates = this.ownKeys().filter((key) => key.protocol === protocol && key.emails.includes(wanted));
    return candidates.find((key) => key.active) ?? candidates[0] ?? null;
  }

  /** Keeps an OpenPGP secret key (armored, protected by `passphrase`) with its public part. */
  async addOpenPgp(input: { privateKey: string; backedUp: boolean }): Promise<OwnKey> {
    const summary = await pgpSummary(input.privateKey);
    if (!summary.hasSecret) throw new CryptoError('invalid-key');
    const { hasSecret: _secret, ...describe } = summary;
    const publicKey = await pgpPublicArmor(input.privateKey);
    return this.add({
      ...describe,
      publicKey,
      sealedSecret: await this.vault.seal(input.privateKey),
      backedUp: input.backedUp,
    });
  }

  /** Keeps an S/MIME identity: its certificates (leaf first) and private key, the key sealed by the passphrase. */
  async addSmime(input: {
    certificates: string;
    privateKey: string;
    passphrase: string;
    backedUp: boolean;
  }): Promise<OwnKey> {
    const summary = await smimeSummary(input.certificates);
    const secret = await sealWithPassphrase(input.privateKey, input.passphrase);
    return this.add({
      ...summary,
      publicKey: certificatePem(input.certificates),
      sealedSecret: await this.vault.seal(secret),
      backedUp: input.backedUp,
    });
  }

  private add(fields: Omit<OwnKey, 'id' | 'published' | 'active'>): OwnKey {
    const stored = this.read();
    const duplicate = stored.own.find(
      (key) => key.protocol === fields.protocol && key.fingerprint === fields.fingerprint,
    );
    if (duplicate) throw new CryptoError('invalid-key', ['already-present']);
    // A key without an address can be neither found for a sender nor offered for a recipient.
    if (fields.emails.length === 0) throw new CryptoError('invalid-key', ['no-address']);
    const hasActive = stored.own.some(
      (key) => key.protocol === fields.protocol && key.active && key.emails.some((email) => fields.emails.includes(email)),
    );
    const key: OwnKey = { ...fields, id: newId(), published: false, active: !hasActive };
    this.write({ ...stored, own: [...stored.own, key] });
    return key;
  }

  /** The sealed secret, opened by the device: still protected by the passphrase of the person. */
  async protectedSecret(id: string): Promise<string> {
    const key = this.ownKeys().find((entry) => entry.id === id);
    if (!key) throw new CryptoError('no-key');
    return this.vault.open(key.sealedSecret);
  }

  /** The PKCS#8 private key of an S/MIME identity, opened with the passphrase. */
  async smimePrivateKey(id: string, passphrase: string): Promise<string> {
    return openWithPassphrase(await this.protectedSecret(id), passphrase);
  }

  update(id: string, change: Partial<Pick<OwnKey, 'backedUp' | 'published' | 'active'>>): void {
    const stored = this.read();
    const target = stored.own.find((key) => key.id === id);
    if (!target) return;
    const own = stored.own.map((key) => {
      if (key.id === id) return { ...key, ...change };
      // One key per protocol and address is the active one.
      if (change.active && key.protocol === target.protocol && key.emails.some((email) => target.emails.includes(email)))
        return { ...key, active: false };
      return key;
    });
    this.write({ ...stored, own });
  }

  removeOwn(id: string): void {
    const stored = this.read();
    this.write({ ...stored, own: stored.own.filter((key) => key.id !== id) });
  }

  /**
   * The best known key of an address for a protocol: one the person checked, then one the person imported
   * themselves, then the newest seen. A key that only arrived in a message never outranks those two.
   */
  peerFor(email: string, protocol: Protocol): PeerKey | null {
    const wanted = email.toLowerCase();
    const found = this.peers().filter((peer) => peer.protocol === protocol && peer.email === wanted);
    return (
      found.find((peer) => peer.verified) ??
      [...found].filter((peer) => peer.source === 'imported').sort((a, b) => b.seenAt.localeCompare(a.seenAt))[0] ??
      [...found].sort((a, b) => b.seenAt.localeCompare(a.seenAt))[0] ??
      null
    );
  }

  /** Keeps the key of another person for an address; a key already known is refreshed, its verification kept. */
  async addPeer(input: { email: string; publicKey: string; protocol: Protocol; source: PeerSource; verified?: boolean }): Promise<PeerKey> {
    const summary: KeySummary =
      input.protocol === 'openpgp' ? await pgpSummary(input.publicKey) : await smimeSummary(input.publicKey);
    const stored = this.read();
    const email = input.email.toLowerCase();
    const existing = stored.peers.find(
      (peer) => peer.email === email && peer.protocol === input.protocol && peer.fingerprint === summary.fingerprint,
    );
    const publicKey = input.protocol === 'openpgp' ? await pgpPublicArmor(input.publicKey) : certificatePem(input.publicKey);
    const peer: PeerKey = {
      ...summary,
      email,
      publicKey,
      source: existing && existing.source === 'imported' ? 'imported' : input.source,
      verified: input.verified ?? existing?.verified ?? false,
      seenAt: new Date().toISOString(),
    };
    this.write({
      ...stored,
      peers: pruned([...stored.peers.filter((candidate) => candidate !== existing), peer]),
    });
    return peer;
  }

  setVerified(peer: PeerKey, verified: boolean): void {
    const stored = this.read();
    this.write({
      ...stored,
      peers: stored.peers.map((candidate) =>
        candidate.email === peer.email && candidate.protocol === peer.protocol && candidate.fingerprint === peer.fingerprint
          ? { ...candidate, verified }
          : candidate,
      ),
    });
  }

  removePeer(peer: PeerKey): void {
    const stored = this.read();
    this.write({
      ...stored,
      peers: stored.peers.filter(
        (candidate) =>
          !(
            candidate.email === peer.email &&
            candidate.protocol === peer.protocol &&
            candidate.fingerprint === peer.fingerprint
          ),
      ),
    });
  }

  /** Whether the public key goes out in the `Autocrypt` header of ordinary messages (off until the person agrees). */
  autocrypt(): boolean {
    return this.read().autocrypt === true;
  }

  setAutocrypt(on: boolean): void {
    this.write({ ...this.read(), autocrypt: on });
  }

  /** Forgets everything (sign-out): the sealed secrets and the public keys of this mailbox. */
  clear(): void {
    this.write({ own: [], peers: [] });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
