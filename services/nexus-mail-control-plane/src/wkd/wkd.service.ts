// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/wkd/wkd.service.ts
// Responsibility:   Implements wkd.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { ControlPlaneStore } from '../database/store.js';
import { DiscoveryService } from '../discovery/discovery.service.js';
import { DomainProblem } from '../problem.js';

const ZBASE32 = 'ybndrfg8ejkmcpqxot1uwisza345h769';
export const WKD_HASH = /^[ybndrfg8ejkmcpqxot1uwisza345h769]{32}$/;
const MAX_KEY_BYTES = 256 * 1024;
const MIN_KEY_BYTES = 32;

/** z-base-32 of a byte string (RFC 6189 alphabet), without padding. */
export function zBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ZBASE32.charAt((value >>> (bits - 5)) & 31);
      bits -= 5;
    }
  }
  if (bits > 0) out += ZBASE32.charAt((value << (5 - bits)) & 31);
  return out;
}

/** Name of the key file in the Web Key Directory: z-base-32 of SHA-1 of the lower-case local part. */
export function wkdHash(localPart: string): string {
  return zBase32(createHash('sha1').update(localPart.toLowerCase(), 'utf8').digest());
}

/**
 * A binary OpenPGP public key packet (RFC 9580): the first octet is a packet header with the high bit set and the
 * tag of a public key (6) in the old or the new format; armored text is refused because the directory serves binary.
 */
function looksLikePublicKey(bytes: Buffer): boolean {
  const first = bytes[0] ?? 0;
  if ((first & 0x80) === 0) return false;
  const tag = (first & 0x40) !== 0 ? first & 0x3f : (first & 0x3c) >> 2;
  return tag === 6;
}

export interface PublishedKey {
  address: string;
  updatedAt: string;
}

/** Public OpenPGP keys of mailbox owners, served from the directory host of the domain (ADR-0078). */
@Injectable()
export class WkdService {
  constructor(
    private readonly store: ControlPlaneStore,
    private readonly discovery: DiscoveryService,
  ) {}

  async publish(subject: string, rawAddress: string, keyBase64: string): Promise<PublishedKey> {
    const address = rawAddress.trim().toLowerCase();
    const owned = (await this.store.mailboxesOf(subject)).find(
      (row) => row.kind === 'user' && row.address === address,
    );
    if (!owned) throw new DomainProblem(404, 'mailbox-not-found', 'Mailbox not found');
    const key = Buffer.from(keyBase64, 'base64');
    if (key.length < MIN_KEY_BYTES || key.length > MAX_KEY_BYTES || !looksLikePublicKey(key))
      throw new DomainProblem(422, 'invalid-key', 'The key is not a binary OpenPGP public key');
    const [localPart = '', domain = ''] = address.split('@');
    await this.store.upsertWkdKey({
      address,
      domain,
      hash: wkdHash(localPart),
      ownerSubject: subject,
      publicKey: key,
    });
    await this.store.audit({ actor: subject, action: 'wkd-key.publish', target: address });
    return { address, updatedAt: new Date().toISOString() };
  }

  async remove(subject: string, rawAddress: string): Promise<void> {
    const address = rawAddress.trim().toLowerCase();
    if (!(await this.store.deleteWkdKey(address, subject)))
      throw new DomainProblem(404, 'key-not-found', 'No key is published for the address');
    await this.store.audit({ actor: subject, action: 'wkd-key.remove', target: address });
  }

  async list(subject: string): Promise<PublishedKey[]> {
    return (await this.store.wkdKeysOf(subject)).map((row) => ({
      address: row.address,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  /** The key file asked for at `openpgpkey.<domain>`; refuses a host that is not the directory of a verified domain. */
  async lookup(host: string, pathDomain: string, hash: string): Promise<Buffer> {
    const domain = await this.discovery.serviceDomain(host, 'openpgpkey');
    if (domain !== pathDomain.toLowerCase() || !WKD_HASH.test(hash))
      throw new DomainProblem(404, 'key-not-found', 'No key found');
    const key = await this.store.wkdKey(domain, hash);
    if (!key) throw new DomainProblem(404, 'key-not-found', 'No key found');
    return key;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
