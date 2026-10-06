import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ProviderHost } from '../../src/oidc/provider-host.service.js';
import { ServiceTokenService } from '../../src/oidc/service-token.service.js';
import {
  KEY_LIFETIME_MS,
  PUBLICATION_LEAD_MS,
  RETIREMENT_GRACE_MS,
  SigningKeysService,
} from '../../src/oidc/signing-keys.service.js';
import { startApp, type TestApp } from '../support/app.js';
import { testDatabase, truncateAll } from '../support/database.js';

let t: TestApp;

beforeAll(async () => {
  const db = testDatabase();
  await truncateAll(db);
  await db.destroy();
  t = await startApp();
});
afterAll(async () => t.close());

const states = async () =>
  (await t.db.selectFrom('signing_keys').select(['kid', 'state']).orderBy('created_at').execute()).map(
    (key) => key.state,
  );

describe('signing key lifecycle', () => {
  it('publishes the next key ahead of use, promotes it, and withdraws the retired key after the grace period', async () => {
    const keys = t.app.get(SigningKeysService);
    const host = t.app.get(ProviderHost);
    const created = (await t.db.selectFrom('signing_keys').select('created_at').executeTakeFirstOrThrow())
      .created_at;
    const at = (offset: number) => new Date(created.getTime() + offset);
    expect(await states()).toEqual(['current']);

    await keys.rotate(at(KEY_LIFETIME_MS - PUBLICATION_LEAD_MS - 1000));
    expect(await states()).toEqual(['current']);

    await host.maintain(at(KEY_LIFETIME_MS - PUBLICATION_LEAD_MS + 1000));
    expect(await states()).toEqual(['current', 'next']);
    const jwks = await request(t.http).get('/oidc/jwks').expect(200);
    expect((jwks.body as { keys: unknown[] }).keys).toHaveLength(2);

    // Too early to promote: the next key has not been published for the full lead time.
    await keys.rotate(at(KEY_LIFETIME_MS));
    expect(await states()).toEqual(['current', 'next']);

    await host.maintain(at(KEY_LIFETIME_MS + PUBLICATION_LEAD_MS + 2000));
    expect((await states()).sort()).toEqual(['current', 'retired']);
    const service = await t.app.get(ServiceTokenService).issue('nexus-mail-control', 'mail:admin');
    expect(service.split('.')).toHaveLength(3);

    await keys.rotate(at(KEY_LIFETIME_MS + PUBLICATION_LEAD_MS + RETIREMENT_GRACE_MS + 10_000));
    expect(await states()).toEqual(['current']);
  });

  it('ages a current key without an activation time from its creation', async () => {
    await t.db
      .updateTable('signing_keys')
      .set({ activated_at: null })
      .where('state', '=', 'current')
      .execute();
    const current = await t.db
      .selectFrom('signing_keys')
      .select('created_at')
      .where('state', '=', 'current')
      .executeTakeFirstOrThrow();
    await t.app.get(SigningKeysService).rotate(new Date(current.created_at.getTime() + KEY_LIFETIME_MS));
    expect(await states()).toContain('next');
  });

  it('refuses to build a key set without a current key', async () => {
    await t.db.deleteFrom('signing_keys').execute();
    await expect(t.app.get(SigningKeysService).keySet()).rejects.toThrow('No current signing key');
    await expect(t.app.get(ServiceTokenService).issue('a', 'b')).rejects.toThrow('No current signing key');
    await t.app.get(SigningKeysService).rotate();
    expect(await states()).toEqual(['current']);
  });
});
