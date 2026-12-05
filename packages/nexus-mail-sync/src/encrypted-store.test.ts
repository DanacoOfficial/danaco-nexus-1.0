// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/encrypted-store.test.ts
// Responsibility:   Implements encrypted-store.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { EncryptedStore, type Sealer } from './encrypted-store.js';
import { MemoryStore } from './store.js';

/** A sealer that is easy to recognise in the store below: base64 of the text, reversed. */
const sealer: Sealer = {
  seal: (plain) =>
    Promise.resolve(`s:${btoa(String.fromCharCode(...new TextEncoder().encode(plain))).split('').reverse().join('')}`),
  open: (sealed) =>
    Promise.resolve(
      new TextDecoder().decode(Uint8Array.from(atob(sealed.slice(2).split('').reverse().join('')), (c) => c.charCodeAt(0))),
    ),
};

describe('EncryptedStore', () => {
  it('keeps the content of objects out of the store below and gives it back whole', async () => {
    const below = new MemoryStore();
    const store = new EncryptedStore(below, sealer);
    await store.put('Email', [{ id: 'e1', subject: 'Tajny temat', preview: 'Poufna treść' }]);
    const raw = JSON.stringify(await below.all('Email'));
    expect(raw).not.toContain('Tajny temat');
    expect(raw).not.toContain('Poufna');
    expect(await store.get('Email', 'e1')).toEqual({ id: 'e1', subject: 'Tajny temat', preview: 'Poufna treść' });
    expect(await store.all('Email')).toHaveLength(1);
  });

  it('seals what waits in the queue and restores the patch and the payload', async () => {
    const below = new MemoryStore();
    const store = new EncryptedStore(below, sealer);
    await store.enqueue({
      id: 'o1',
      type: 'Outbox',
      objectId: 'w1',
      patch: null,
      destroy: false,
      createdAt: 1,
      attempts: 0,
      payload: { fields: { text: 'Treść do wysłania' } },
    });
    expect(JSON.stringify(await below.pending())).not.toContain('Treść do wysłania');
    const [operation] = await store.pending();
    expect(operation?.payload).toEqual({ fields: { text: 'Treść do wysłania' } });
    await store.retry('o1');
    expect((await store.pending())[0]?.attempts).toBe(1);
  });

  it('still reads rows stored before sealing and seals them on request', async () => {
    const below = new MemoryStore();
    await below.put('Note', [{ id: 'n1', text: 'stara notatka' }]);
    const store = new EncryptedStore(below, sealer);
    expect(await store.get('Note', 'n1')).toEqual({ id: 'n1', text: 'stara notatka' });
    await store.sealExisting();
    expect(JSON.stringify(await below.all('Note'))).not.toContain('stara notatka');
    expect(await store.get('Note', 'n1')).toEqual({ id: 'n1', text: 'stara notatka' });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
