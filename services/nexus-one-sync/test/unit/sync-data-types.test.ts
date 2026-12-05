// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/unit/sync-data-types.test.ts
// Responsibility:   Implements sync-data-types.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { create, toBinary } from '@bufbuild/protobuf';
import { describe, expect, it } from 'vitest';
import { EntitySpecificsSchema } from '../../src/proto/generated/components/sync/protocol/entity_specifics_pb';
import {
  DataType,
  decodeToken,
  encodeToken,
  rootTag,
  SENSITIVE_TYPES,
  serverId,
  specificsShape,
} from '../../src/sync/data-types';
import { isEncryptedOnly } from '../../src/sync/sync.service';

describe('sync data types', () => {
  it('reads the data type and encryption of serialized specifics', () => {
    const bookmark = toBinary(
      EntitySpecificsSchema,
      create(EntitySpecificsSchema, {
        specificsVariant: { case: 'bookmark', value: { url: 'https://a.test' } },
      }),
    );
    expect(specificsShape(bookmark)).toEqual({ dataType: DataType.BOOKMARKS, encrypted: false });
    const sealed = toBinary(
      EntitySpecificsSchema,
      create(EntitySpecificsSchema, {
        encrypted: { keyName: 'k', blob: 'b' },
        specificsVariant: { case: 'preference', value: {} },
      }),
    );
    expect(specificsShape(sealed)).toEqual({ dataType: 37702, encrypted: true });
    expect(specificsShape(new Uint8Array())).toEqual({ dataType: undefined, encrypted: false });
  });

  it('round-trips progress tokens and ignores foreign ones', () => {
    expect(decodeToken(encodeToken(1234567890123n))).toBe(1234567890123n);
    expect(decodeToken(new Uint8Array([1, 2, 3]))).toBe(0n);
  });

  it('names top-level folders and server ids like Chromium', () => {
    expect(rootTag(DataType.NIGORI)).toBe('google_chrome_nigori');
    expect(rootTag(DataType.BOOKMARKS)).toBe('google_chrome_bookmarks');
    expect(serverId(DataType.PASSWORDS, 'tag')).toBe('45873_tag');
  });

  it('treats passkeys as sensitive and matches the protocol field number', () => {
    const passkey = toBinary(
      EntitySpecificsSchema,
      create(EntitySpecificsSchema, {
        specificsVariant: { case: 'webauthnCredential', value: {} },
      }),
    );
    expect(specificsShape(passkey).dataType).toBe(DataType.WEBAUTHN_CREDENTIAL);
    expect(SENSITIVE_TYPES.has(DataType.WEBAUTHN_CREDENTIAL)).toBe(true);
  });

  it('treats a password without its variant as not encrypted', () => {
    expect(isEncryptedOnly(DataType.PASSWORDS, create(EntitySpecificsSchema), true)).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
