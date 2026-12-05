// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/packet-list.ts
// Responsibility:   Implements packet-list.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Hermes lacks Symbol.species; openpgp.js needs this concat.
export function keepPacketListOnConcat(PacketList: new () => unknown[]): void {
  if (new PacketList().concat([]) instanceof PacketList) return;
  Object.defineProperty(PacketList.prototype, 'concat', {
    configurable: true,
    writable: true,
    value: function concat(this: unknown[], ...items: unknown[]): unknown[] {
      const joined = new PacketList();
      joined.push(...this);
      for (const item of items) {
        if (Array.isArray(item)) joined.push(...(item as unknown[]));
        else joined.push(item);
      }
      return joined;
    },
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
