import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { and, eq, isNotNull } from 'drizzle-orm';
import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { uuidv7 } from '../../src/common/ids';
import { DATABASE, type Database } from '../../src/database/db';
import { auditEvents, devices, syncEntities, syncStores } from '../../src/database/schema';
import { ExternalIdentityService } from '../../src/identity/external-identity.service';
import { NEXUS_PROVIDER } from '../../src/oauth/oauth.service';
import { createSyncApp } from '../../src/sync/sync.module';
import { startApp, uniqueEmail, type TestApp } from '../support/app';

const SECRET = randomBytes(32).toString('base64url');

let t: TestApp;
let sync: NestFastifyApplication;
let unconfigured: NestFastifyApplication;
let db: Database;

beforeAll(async () => {
  t = await startApp({ NEXUS_ONE_SYNC_SEKRET: SECRET });
  db = t.app.get<Database>(DATABASE);
  sync = await createSyncApp(t.config, undefined, t.clock);
  await sync.init();
  await sync.getHttpAdapter().getInstance().ready();
  unconfigured = await createSyncApp(
    { ...t.config, NEXUS_ONE_SYNC_SEKRET: undefined },
    undefined,
    t.clock,
  );
  await unconfigured.init();
  await unconfigured.getHttpAdapter().getInstance().ready();
});
afterAll(async () => {
  await unconfigured.close();
  await sync.close();
  await t.close();
});

/** A Nexus One account created by Nexus sign-in (ADR-0041), optionally with Sync data and devices. */
async function nexusAccount(withData: boolean) {
  const sub = randomUUID();
  const email = uniqueEmail('nexus-sync');
  const { id: accountId } = await t.app
    .get(ExternalIdentityService)
    .resolveOwnerAccount(
      NEXUS_PROVIDER,
      { subject: sub, email, emailVerified: true, name: 'Nexus User' },
      { ip: '10.0.0.1', userAgent: 'NexusOne/154' },
    );
  if (withData) {
    await db.insert(syncStores).values({
      accountId,
      birthday: randomUUID(),
      keystoreKey: randomBytes(16),
    });
    await db.insert(syncEntities).values(
      ['bookmark-1', 'password-1'].map((idString, index) => ({
        accountId,
        idString,
        dataType: 32904 + index,
        version: 1n,
        ctime: 1n,
        mtime: 1n,
        specifics: randomBytes(8),
      })),
    );
    await db.insert(devices).values([
      {
        id: uuidv7(),
        accountId,
        name: 'Desktop',
        platform: 'linux',
        syncCacheGuid: randomUUID(),
      },
      { id: uuidv7(), accountId, name: 'Nexus One', platform: 'linux' },
    ]);
  }
  return { accountId, sub };
}

async function counts(accountId: string) {
  const stores = await db.select().from(syncStores).where(eq(syncStores.accountId, accountId));
  const entities = await db
    .select()
    .from(syncEntities)
    .where(eq(syncEntities.accountId, accountId));
  const syncDevices = await db
    .select()
    .from(devices)
    .where(and(eq(devices.accountId, accountId), isNotNull(devices.syncCacheGuid)));
  const allDevices = await db.select().from(devices).where(eq(devices.accountId, accountId));
  return {
    stores: stores.length,
    entities: entities.length,
    syncDevices: syncDevices.length,
    devices: allDevices.length,
  };
}

function remove(sub: string, secret?: string, app = sync) {
  return app.inject({
    method: 'POST',
    url: `/wewnetrzne/konta/${sub}/usun`,
    headers: secret === undefined ? {} : { 'x-nexus-one-sekret': secret },
  });
}

describe('Sync data deletion for a deleted Danaco Nexus account', () => {
  it('rejects calls without the shared secret or with a wrong one', async () => {
    const { accountId, sub } = await nexusAccount(true);
    for (const res of [await remove(sub), await remove(sub, 'wrong'), await remove(sub, '')]) {
      expect(res.statusCode).toBe(403);
      expect(res.headers['content-type']).toContain('application/problem+json');
      expect(res.json()).toMatchObject({ status: 403, code: 'forbidden' });
    }
    expect(await counts(accountId)).toEqual({ stores: 1, entities: 2, syncDevices: 1, devices: 2 });
  });

  it('rejects every call when no secret is configured', async () => {
    const { accountId, sub } = await nexusAccount(true);
    const res = await remove(sub, SECRET, unconfigured);
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ code: 'forbidden' });
    expect((await counts(accountId)).stores).toBe(1);
  });

  it('validates the subject as a UUID', async () => {
    const res = await remove('not-a-uuid', SECRET);
    expect(res.statusCode).toBe(400);
  });

  it('answers 204 for an unknown subject and for an account without Sync data', async () => {
    expect((await remove(randomUUID(), SECRET)).statusCode).toBe(204);
    const { accountId, sub } = await nexusAccount(false);
    expect((await remove(sub, SECRET)).statusCode).toBe(204);
    expect(await counts(accountId)).toEqual({ stores: 0, entities: 0, syncDevices: 0, devices: 0 });
  });

  it('deletes Sync devices of an account whose store is already gone', async () => {
    const { accountId, sub } = await nexusAccount(false);
    await db.insert(devices).values({
      id: uuidv7(),
      accountId,
      name: 'Desktop',
      platform: 'linux',
      syncCacheGuid: randomUUID(),
    });
    expect((await remove(sub, SECRET)).statusCode).toBe(204);
    expect(await counts(accountId)).toEqual({ stores: 0, entities: 0, syncDevices: 0, devices: 0 });
    const events = await db.select().from(auditEvents).where(eq(auditEvents.accountId, accountId));
    expect(events.filter((event) => event.type === 'sync_data_cleared')).toHaveLength(1);
  });

  it('deletes the Sync store, entities and Sync devices of the account only', async () => {
    const target = await nexusAccount(true);
    const other = await nexusAccount(true);

    const res = await remove(target.sub.toUpperCase(), SECRET);
    expect(res.statusCode).toBe(204);
    expect(res.body).toBe('');
    expect(await counts(target.accountId)).toEqual({
      stores: 0,
      entities: 0,
      syncDevices: 0,
      devices: 1,
    });
    expect(await counts(other.accountId)).toEqual({
      stores: 1,
      entities: 2,
      syncDevices: 1,
      devices: 2,
    });

    const events = await db
      .select()
      .from(auditEvents)
      .where(
        and(eq(auditEvents.accountId, target.accountId), eq(auditEvents.type, 'sync_data_cleared')),
      );
    expect(events).toHaveLength(1);
    expect(events[0]!.details).toEqual({ reason: 'nexus_account_deleted' });
    expect(events[0]!.ip).toBeNull();
    expect(events[0]!.userAgent).toBeNull();

    expect((await remove(target.sub, SECRET)).statusCode).toBe(204);
    expect(await counts(target.accountId)).toEqual({
      stores: 0,
      entities: 0,
      syncDevices: 0,
      devices: 1,
    });
  });
});
