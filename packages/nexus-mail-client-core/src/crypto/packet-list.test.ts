// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/packet-list.test.ts
// Responsibility:   Implements packet-list.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { PacketList } from 'openpgp';
import { describe, expect, it } from 'vitest';
import { keepPacketListOnConcat } from './packet-list.js';

describe('keepPacketListOnConcat', () => {
  it('keeps the subclass on an engine without Symbol.species, as Hermes', () => {
    class List extends Array<number> {
      static override get [Symbol.species]() {
        return Array;
      }
    }
    expect(List.of(1).concat([2])).not.toBeInstanceOf(List);
    keepPacketListOnConcat(List);
    const joined = List.of(1).concat([2, 3], 4);
    expect(joined).toBeInstanceOf(List);
    expect([...joined]).toEqual([1, 2, 3, 4]);
  });

  it('leaves the list of openpgp.js alone where concat already keeps it', () => {
    keepPacketListOnConcat(PacketList);
    expect(Object.hasOwn(PacketList.prototype, 'concat')).toBe(false);
    expect(new PacketList().concat([])).toBeInstanceOf(PacketList);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
