// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/sync/data-types.ts
// Responsibility:   Implements data-types.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { BinaryReader, WireType } from '@bufbuild/protobuf/wire';

/**
 * Data types are identified the way the protocol does: by the field number of their
 * EntitySpecifics variant (components/sync/base/data_type.cc). Nexus types use the same scheme
 * with numbers reserved for forks (ADR-0013), so they need no server change.
 */
export const DataType = {
  BOOKMARKS: 32904,
  PREFERENCES: 37702,
  PASSWORDS: 45873,
  NIGORI: 47745,
  WIFI_CONFIGURATIONS: 662827,
  AUTOFILL_WALLET: 306270,
  AUTOFILL_WALLET_USAGE: 1033580,
  AUTOFILL_WALLET_CREDENTIAL: 1164238,
  CONTACT_INFO: 1034378,
  INCOMING_PASSWORD_SHARING_INVITATION: 1141935,
  OUTGOING_PASSWORD_SHARING_INVITATION: 1142081,
  WEBAUTHN_CREDENTIAL: 895275,
  DANACO_NEXUS_1_COLLECTIONS: 500000001,
  DANACO_NEXUS_1_WORKSPACES: 500000002,
} as const;

/** Types the server accepts only end-to-end encrypted under a sync passphrase (ADR-0021). */
export const SENSITIVE_TYPES: ReadonlySet<number> = new Set([
  DataType.PASSWORDS,
  DataType.WIFI_CONFIGURATIONS,
  DataType.AUTOFILL_WALLET,
  DataType.AUTOFILL_WALLET_USAGE,
  DataType.AUTOFILL_WALLET_CREDENTIAL,
  DataType.CONTACT_INFO,
  DataType.INCOMING_PASSWORD_SHARING_INVITATION,
  DataType.OUTGOING_PASSWORD_SHARING_INVITATION,
  // Passkeys: private keys of WebAuthn credentials.
  DataType.WEBAUTHN_CREDENTIAL,
]);

const ENCRYPTED_FIELD = 1;

export interface SpecificsShape {
  /** Field number of the data type variant, undefined when none is present. */
  dataType: number | undefined;
  /** Whether EntitySpecifics.encrypted (field 1) is present. */
  encrypted: boolean;
}

/**
 * Reads which fields a serialized EntitySpecifics carries without decoding the payload. Encrypted
 * entities still carry an empty variant field that names their type ("The extension for the
 * datatype will continue to exist", entity_specifics.proto), so the type is always visible.
 */
export function specificsShape(bytes: Uint8Array): SpecificsShape {
  const reader = new BinaryReader(bytes);
  let dataType: number | undefined;
  let encrypted = false;
  while (reader.pos < reader.len) {
    const [field, wireType] = reader.tag();
    if (field === ENCRYPTED_FIELD) encrypted = true;
    else dataType ??= field;
    reader.skip(wireType as WireType, field);
  }
  return { dataType, encrypted };
}

/** A present-but-empty variant field: tag (field number, length-delimited) followed by length 0. */
export function emptySpecifics(dataType: number): Buffer {
  const bytes: number[] = [];
  let tag = dataType * 8 + 2;
  while (tag > 0x7f) {
    bytes.push((tag & 0x7f) | 0x80);
    tag = Math.floor(tag / 128);
  }
  bytes.push(tag, 0);
  return Buffer.from(bytes);
}

/** Root tag of a type's top-level folder, as DataTypeToProtocolRootTag produces it. */
export function rootTag(dataType: number): string {
  return dataType === DataType.NIGORI ? 'google_chrome_nigori' : 'google_chrome_bookmarks';
}

/** Server IDs follow the loopback server: "<field number>_<inner id>". */
export function serverId(dataType: number, innerId: string): string {
  return `${dataType}_${innerId}`;
}

/** Progress markers carry the highest version the client has seen, as 8 big-endian bytes. */
export function encodeToken(version: bigint): Uint8Array {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setBigUint64(0, version);
  return bytes;
}

/** Unknown or malformed tokens (other servers, old formats) restart the type from scratch. */
export function decodeToken(token: Uint8Array): bigint {
  if (token.length !== 8) return 0n;
  return new DataView(token.buffer, token.byteOffset, 8).getBigUint64(0);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
