// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/types.ts
// Responsibility:   Implements types.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Shared shapes of the end-to-end encryption of the clients (OpenPGP and S/MIME, ADR-0011, ADR-0096). Keys and
 * certificates are plain strings (armor, PEM) so that every platform can store and show them.
 */

export type Protocol = 'openpgp' | 'smime';

/** What a key or certificate can be used for by the person who owns it. */
export interface KeySummary {
  protocol: Protocol;
  /** Hex fingerprint of an OpenPGP key, hex SHA-256 of the DER of an S/MIME certificate. */
  fingerprint: string;
  /** Addresses the key or certificate is issued for, lower case. */
  emails: string[];
  /** Name of the owner as written in the key (user ID or certificate subject). */
  name: string;
  created: string;
  /** Null when the key does not expire. */
  expires: string | null;
  /** Algorithm in words, for the key screen ("ed25519", "rsa 4096"). */
  algorithm: string;
}

/** A key pair of the person: the public part in the open, the secret part only sealed (see `KeyVault`). */
export interface OwnKey extends KeySummary {
  id: string;
  /** Armored public key (OpenPGP) or PEM certificate with its chain (S/MIME). */
  publicKey: string;
  /** The secret part, protected by the passphrase and sealed with the key of the device. */
  sealedSecret: string;
  /** Whether the person confirmed the backup of the secret part (the interface insists on it before first use). */
  backedUp: boolean;
  /** OpenPGP only: the key was published in the key directory of the server. */
  published: boolean;
  /** Which of the person's keys signs and decrypts by default for this address. */
  active: boolean;
}

/** Where a key of another person came from; decides how far it is trusted. */
export type PeerSource = 'autocrypt' | 'directory' | 'imported' | 'message';

export interface PeerKey extends KeySummary {
  /** Address the key is kept for. */
  email: string;
  publicKey: string;
  source: PeerSource;
  /** The person checked the fingerprint with its owner. */
  verified: boolean;
  seenAt: string;
}

export type SignatureState = 'valid' | 'invalid' | 'unknown-key' | 'none';

export interface SignatureReport {
  state: SignatureState;
  protocol: Protocol | null;
  /** Fingerprint or key ID of the signer, when it can be told. */
  signer: string | null;
  /** Address of the signer, when known. */
  signerEmail: string | null;
  /** The signer address is not the address in the From header of the message. */
  differsFromSender: boolean;
  /** S/MIME only: the certificate chain was not checked against a trusted root (the clients carry none). */
  chainUnchecked: boolean;
}

export const NO_SIGNATURE: SignatureReport = {
  state: 'none',
  protocol: null,
  signer: null,
  signerEmail: null,
  differsFromSender: false,
  chainUnchecked: false,
};

/** One attachment of an opened protected message. */
export interface OpenedAttachment {
  name: string;
  type: string;
  bytes: Uint8Array;
  cid: string | null;
}

/** The content of a protected message after it was decrypted and its signature checked on this device. */
export interface OpenedContent {
  text: string;
  html: string | null;
  attachments: OpenedAttachment[];
  signature: SignatureReport;
  /** The protocol the message was protected with. */
  protocol: Protocol;
  encrypted: boolean;
}

/** A person's choice for one outgoing message. */
export interface Protection {
  encrypt: boolean;
  sign: boolean;
  protocol: Protocol;
}

export class CryptoError extends Error {
  constructor(
    readonly reason:
      | 'locked'
      | 'wrong-passphrase'
      | 'no-key'
      | 'no-recipient-key'
      | 'not-for-me'
      | 'invalid-key'
      | 'unsupported'
      | 'damaged'
      | 'directory',
    readonly detail: string[] = [],
  ) {
    super(`crypto: ${reason}${detail.length ? ` (${detail.join(', ')})` : ''}`);
    this.name = 'CryptoError';
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
