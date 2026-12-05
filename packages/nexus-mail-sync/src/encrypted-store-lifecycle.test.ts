// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/encrypted-store-lifecycle.test.ts
// Responsibility:   Implements encrypted-store-lifecycle.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { EncryptedStore, type Sealer } from './encrypted-store.js';
import { MemoryStore, type PendingOperation } from './store.js';

const reversed = (text: string) => [...text].reverse().join('');

/** A sealer whose output does not show the text: the text written backwards after a marker. */
const sealer: Sealer = {
  seal: (plain) => Promise.resolve(`sealed:${reversed(plain)}`),
  open: (sealed) => Promise.resolve(reversed(sealed.slice('sealed:'.length))),
};

const operation = (extra: Partial<PendingOperation> = {}): PendingOperation => ({
  id: 'o1',
  type: 'Email',
  objectId: 'e1',
  patch: { 'keywords/$seen': true },
  destroy: false,
  createdAt: 1,
  attempts: 0,
  ...extra,
});

describe('EncryptedStore passing things through', () => {
  it('hands state, removal, clearing and completion to the store below', async () => {
    const below = new MemoryStore();
    const store = new EncryptedStore(below, sealer);
    await store.setState('Email', 's1');
    expect(await store.state('Email')).toBe('s1');
    expect(await below.state('Email')).toBe('s1');
    await store.put('Email', [{ id: 'a' }, { id: 'b' }]);
    await store.remove('Email', ['a']);
    expect((await store.all('Email')).map((object) => object.id)).toEqual(['b']);
    await store.clear('Email');
    expect(await store.all('Email')).toEqual([]);
    expect(await store.state('Email')).toBeNull();
    await store.enqueue(operation());
    await store.complete('o1');
    expect(await store.pending()).toEqual([]);
  });

  it('answers nothing for an object that is not there and writes nothing for an empty batch', async () => {
    const writes: number[] = [];
    class CountingStore extends MemoryStore {
      override put(...args: Parameters<MemoryStore['put']>) {
        writes.push(args[1].length);
        return super.put(...args);
      }
    }
    const store = new EncryptedStore(new CountingStore(), sealer);
    expect(await store.get('Email', 'missing')).toBeUndefined();
    await store.put('Email', []);
    expect(writes).toEqual([]);
    await store.put('Email', [{ id: 'a' }]);
    expect(writes).toEqual([1]);
  });
});

describe('EncryptedStore and the queue', () => {
  it('reads an operation that was queued before sealing as it is', async () => {
    const below = new MemoryStore();
    await below.enqueue(operation());
    const [waiting] = await new EncryptedStore(below, sealer).pending();
    expect(waiting).toEqual(operation());
  });

  it('gives back a patch of an operation that has no payload without inventing one', async () => {
    const store = new EncryptedStore(new MemoryStore(), sealer);
    await store.enqueue(operation());
    const [waiting] = await store.pending();
    expect(waiting?.patch).toEqual({ 'keywords/$seen': true });
    expect(waiting).not.toHaveProperty('payload');
  });

  it('seals old operations, leaves sealed ones alone and can run again', async () => {
    const below = new MemoryStore();
    const store = new EncryptedStore(below, sealer);
    await below.enqueue(operation({ id: 'old', patch: { secret: 'tak' } }));
    await store.enqueue(operation({ id: 'new', createdAt: 2 }));
    await store.sealExisting([]);
    await store.sealExisting([]);
    expect((await below.pending()).map((waiting) => waiting.patch)).toEqual([null, null]);
    expect(await store.pending()).toEqual([
      operation({ id: 'old', patch: { secret: 'tak' } }),
      operation({ id: 'new', createdAt: 2 }),
    ]);
  });

  it('seals only the data types it is given and skips a type with nothing open', async () => {
    const below = new MemoryStore();
    await below.put('Note', [{ id: 'n1', text: 'notatka' }]);
    await below.put('Email', [{ id: 'e1', subject: 'temat' }]);
    const store = new EncryptedStore(below, sealer);
    await store.sealExisting(['Note', 'Calendar']);
    expect(JSON.stringify(await below.all('Note'))).not.toContain('notatka');
    expect(JSON.stringify(await below.all('Email'))).toContain('temat');
  });
});

describe('EncryptedStore closing', () => {
  it('closes the store below when it can be closed and does nothing when it cannot', () => {
    let closed = 0;
    const closable = Object.assign(new MemoryStore(), {
      close: () => {
        closed += 1;
      },
    });
    new EncryptedStore(closable, sealer).close();
    expect(closed).toBe(1);
    expect(() => {
      new EncryptedStore(new MemoryStore(), sealer).close();
    }).not.toThrow();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
