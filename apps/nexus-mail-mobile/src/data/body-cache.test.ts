// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/data/body-cache.test.ts
// Responsibility:   Implements body-cache.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email } from '@nexus-mail/jmap-client';
import type { Sealer } from '@nexus-mail/sync';
import { beforeEach, describe, expect, it } from 'vitest';
import { BODY_CACHE_LIMIT, BodyCache } from './body-cache';
import { migrate, type SqlDatabase } from './sqlite-store';
import { memoryDatabase } from './test-database';

const message = (id: string) => ({ id, subject: `Temat ${id}`, textBody: [], bodyValues: {} }) as unknown as Email;

/** A reversible sealing: the text is turned around and wrapped in the two fields a sealed row has. */
const sealer: Sealer = {
  seal: (text) => Promise.resolve(JSON.stringify({ iv: 'iv', data: [...text].reverse().join('') })),
  open: (sealed) => Promise.resolve([...(JSON.parse(sealed) as { data: string }).data].reverse().join('')),
};

let database: SqlDatabase;

beforeEach(async () => {
  database = memoryDatabase();
  await migrate(database);
});

describe('messages opened on the phone', () => {
  it('keeps a message whole and gives it back', async () => {
    const cache = new BodyCache(database);
    await cache.put(message('m1'));
    await expect(cache.get('m1')).resolves.toMatchObject({ id: 'm1', subject: 'Temat m1' });
    await expect(cache.get('other')).resolves.toBeUndefined();
  });

  it('replaces a message that is opened again', async () => {
    const cache = new BodyCache(database);
    await cache.put(message('m1'));
    await cache.put({ ...message('m1'), subject: 'Nowy temat' });
    await expect(cache.get('m1')).resolves.toMatchObject({ subject: 'Nowy temat' });
  });

  it('keeps only the most recently opened ones', async () => {
    let clock = 0;
    const cache = new BodyCache(database, () => (clock += 1), 2);
    await cache.put(message('m1'));
    await cache.put(message('m2'));
    await cache.put(message('m3'));
    await expect(cache.get('m1')).resolves.toBeUndefined();
    await expect(cache.get('m2')).resolves.toBeDefined();
    await expect(cache.get('m3')).resolves.toBeDefined();
    expect(BODY_CACHE_LIMIT).toBe(200);
  });

  it('forgets the given messages, and none when the list is empty', async () => {
    const cache = new BodyCache(database);
    await cache.put(message('m1'));
    await cache.put(message('m2'));
    await cache.remove([]);
    await expect(cache.get('m1')).resolves.toBeDefined();
    await cache.remove(['m1']);
    await expect(cache.get('m1')).resolves.toBeUndefined();
    await expect(cache.get('m2')).resolves.toBeDefined();
  });
});

describe('sealed messages', () => {
  it('stores a message sealed, so that the row does not hold its text', async () => {
    const cache = new BodyCache(database, Date.now, 10, sealer);
    await cache.put(message('m1'));
    const row = await database.getFirstAsync<{ json: string }>('SELECT json FROM bodies WHERE id = ?', ['m1']);
    expect(row?.json).not.toContain('Temat m1');
    expect(JSON.parse(row!.json)).toMatchObject({ iv: 'iv' });
    await expect(cache.get('m1')).resolves.toMatchObject({ id: 'm1', subject: 'Temat m1' });
  });

  it('still reads a message stored before sealing was turned on', async () => {
    await new BodyCache(database).put(message('m1'));
    await expect(new BodyCache(database, Date.now, 10, sealer).get('m1')).resolves.toMatchObject({ id: 'm1' });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
