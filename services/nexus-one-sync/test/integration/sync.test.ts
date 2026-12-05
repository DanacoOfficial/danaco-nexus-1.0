// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/integration/sync.test.ts
// Responsibility:   Implements sync.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { create, fromBinary, toBinary, type MessageInitShape } from '@bufbuild/protobuf';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { and, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE, type Database } from '../../src/database/db';
import { syncEntities } from '../../src/database/schema';
import { EntitySpecificsSchema } from '../../src/proto/generated/components/sync/protocol/entity_specifics_pb';
import { NigoriSpecifics_PassphraseType } from '../../src/proto/generated/components/sync/protocol/nigori_specifics_pb';
import { SyncEnums_ErrorType } from '../../src/proto/generated/components/sync/protocol/sync_enums_pb';
import type { SyncEntity } from '../../src/proto/generated/components/sync/protocol/sync_entity_pb';
import { SyncEntitySchema } from '../../src/proto/generated/components/sync/protocol/sync_entity_pb';
import {
  ClientToServerMessage_Contents,
  ClientToServerMessageSchema,
  ClientToServerResponseSchema,
  CommitResponse_ResponseType,
} from '../../src/proto/generated/components/sync/protocol/sync_pb';
import { DataType, encodeToken } from '../../src/sync/data-types';
import { SYNC_BODY_LIMIT, SYNC_SCOPE } from '../../src/sync/sync.controller';
import { createSyncApp } from '../../src/sync/sync.module';
import { GET_UPDATES_BATCH } from '../../src/sync/sync.service';
import { TokensService } from '../../src/tokens/tokens.service';
import { gzipSync } from 'node:zlib';
import { AccountClient, createAccount, startApp, type TestApp } from '../support/app';

let t: TestApp;
let sync: NestFastifyApplication;

beforeAll(async () => {
  t = await startApp();
  sync = await createSyncApp(t.config, undefined, t.clock);
  await sync.init();
  await sync.getHttpAdapter().getInstance().ready();
});
afterAll(async () => {
  await sync.close();
  await t.close();
});

async function account() {
  return (await createAccount(t)).id;
}

async function syncToken(
  accountId: string,
  audience: 'sync' | 'account' = 'sync',
  scopes = [SYNC_SCOPE],
) {
  const tokens = t.app.get(TokensService);
  const { sessionId } = await tokens.createSession(accountId, 'nexus-browser', ['pwd'], {
    ip: '10.0.0.1',
    userAgent: 'NexusOne/154',
  });
  return (await tokens.issueAccessToken(accountId, sessionId, audience, scopes, ['pwd']))
    .accessToken;
}

/** A browser profile speaking the Chromium Sync protocol: birthday, progress markers, cache GUID. */
class Profile {
  birthday = '';
  markers = new Map<number, Uint8Array>();
  readonly cacheGuid = randomUUID();
  keys: Uint8Array[] = [];

  constructor(readonly token: string) {}

  async send(
    message: MessageInitShape<typeof ClientToServerMessageSchema>,
    birthday = this.birthday,
  ) {
    const body = toBinary(
      ClientToServerMessageSchema,
      create(ClientToServerMessageSchema, {
        share: '',
        ...(birthday ? { storeBirthday: birthday } : {}),
        ...message,
      }),
    );
    const res = await sync.inject({
      method: 'POST',
      url: '/chrome-sync/command/?client=Nexus+One&client_id=test',
      // Like Chromium's HttpBridge, which gzips every request body.
      payload: gzipSync(body),
      headers: {
        'content-type': 'application/octet-stream',
        'content-encoding': 'gzip',
        authorization: `Bearer ${this.token}`,
      },
    });
    if (res.statusCode !== 200) return { status: res.statusCode, response: undefined };
    const response = fromBinary(ClientToServerResponseSchema, res.rawPayload);
    if (response.errorCode === SyncEnums_ErrorType.SUCCESS) this.birthday = response.storeBirthday;
    return { status: res.statusCode, response };
  }

  async update(types: number[], needKey = false): Promise<SyncEntity[]> {
    const { response } = await this.send({
      messageContents: ClientToServerMessage_Contents.GET_UPDATES,
      getUpdates: {
        needEncryptionKey: needKey,
        fromProgressMarker: types.map((dataTypeId) => ({
          dataTypeId,
          token: this.markers.get(dataTypeId) ?? new Uint8Array(),
        })),
      },
    });
    for (const marker of response!.getUpdates!.newProgressMarker)
      this.markers.set(marker.dataTypeId, marker.token);
    if (response!.getUpdates!.encryptionKeys.length)
      this.keys = response!.getUpdates!.encryptionKeys;
    return response!.getUpdates!.entries;
  }

  async commit(entries: MessageInitShape<typeof SyncEntitySchema>[]) {
    const { response } = await this.send({
      messageContents: ClientToServerMessage_Contents.COMMIT,
      commit: { cacheGuid: this.cacheGuid, entries },
    });
    return response!.commit!.entryresponse;
  }
}

const bookmark = (title: string, url: string) => ({
  bookmark: { url, legacyCanonicalizedTitle: title, fullTitle: title },
});

describe('Nexus Sync (Chromium Sync protocol, ADR-0005)', () => {
  it('synchronizes bookmarks between two profiles with optimistic concurrency', async () => {
    const accountId = await account();
    const [a, b] = [
      new Profile(await syncToken(accountId)),
      new Profile(await syncToken(accountId)),
    ];

    const nigori = await a.update([DataType.NIGORI], true);
    expect(nigori).toHaveLength(1);
    expect(nigori[0]!.serverDefinedUniqueTag).toBe('google_chrome_nigori');
    expect(a.keys).toHaveLength(1);
    expect(a.keys[0]!.length).toBe(16);

    const folders = await a.update([DataType.BOOKMARKS]);
    expect(folders.map((f) => f.serverDefinedUniqueTag).sort()).toEqual([
      'bookmark_bar',
      'google_chrome_bookmarks',
      'other_bookmarks',
      'synced_bookmarks',
    ]);
    const bar = folders.find((f) => f.serverDefinedUniqueTag === 'bookmark_bar')!;

    const [folder, child] = await a.commit([
      {
        idString: 'c-folder',
        parentIdString: bar.idString,
        version: 0n,
        folder: true,
        name: 'Work',
        specifics: { specificsVariant: { case: 'bookmark', value: { fullTitle: 'Work' } } },
      },
      {
        idString: 'c-child',
        parentIdString: 'c-folder',
        version: 0n,
        name: 'Nexus',
        specifics: {
          specificsVariant: {
            case: 'bookmark',
            value: bookmark('Nexus', 'https://nexus-one.app').bookmark,
          },
        },
      },
    ]);
    expect(folder!.responseType).toBe(CommitResponse_ResponseType.SUCCESS);
    expect(folder!.idString).toMatch(/^32904_/);
    expect(child!.responseType).toBe(CommitResponse_ResponseType.SUCCESS);

    const seen = await b.update([DataType.BOOKMARKS]);
    const received = seen.find((e) => e.idString === child!.idString)!;
    expect(received.parentIdString).toBe(folder!.idString);
    expect(
      received.specifics?.specificsVariant.case === 'bookmark' &&
        received.specifics.specificsVariant.value.url,
    ).toBe('https://nexus-one.app');
    expect(received.originatorCacheGuid).toBe(a.cacheGuid);

    const [renamed] = await b.commit([
      { ...received, name: 'Nexus One', version: received.version },
    ]);
    expect(renamed!.responseType).toBe(CommitResponse_ResponseType.SUCCESS);
    const [stale] = await a.commit([
      {
        idString: child!.idString,
        parentIdString: folder!.idString,
        version: child!.version,
        name: 'Old',
        specifics: { specificsVariant: { case: 'bookmark', value: {} } },
      },
    ]);
    expect(stale!.responseType).toBe(CommitResponse_ResponseType.CONFLICT);
    expect(stale!.version).toBe(renamed!.version);

    // Incremental update: everything newer than A's marker (its own commits included, as the
    // protocol returns them), each entity once in its latest version.
    expect((await a.update([DataType.BOOKMARKS])).map((e) => e.name)).toEqual([
      'Work',
      'Nexus One',
    ]);
    expect(await a.update([DataType.BOOKMARKS])).toEqual([]);
    // A folder deletion removes its subtree.
    const [deleted] = await a.commit([
      {
        idString: folder!.idString,
        parentIdString: bar.idString,
        version: folder!.version,
        folder: true,
        deleted: true,
        specifics: { specificsVariant: { case: 'bookmark', value: {} } },
      },
    ]);
    expect(deleted!.responseType).toBe(CommitResponse_ResponseType.SUCCESS);
    const tombstones = await b.update([DataType.BOOKMARKS]);
    expect(
      tombstones
        .filter((e) => e.deleted)
        .map((e) => e.idString)
        .sort(),
    ).toEqual([child!.idString, folder!.idString].sort());

    // An item created and deleted offline never reached the server: nothing to do.
    const [ghost] = await a.commit([
      {
        idString: 'c-ghost',
        version: 0n,
        deleted: true,
        specifics: { specificsVariant: { case: 'bookmark', value: {} } },
      },
    ]);
    expect(ghost!.responseType).toBe(CommitResponse_ResponseType.SUCCESS);
  });

  it('refuses a commit that changes the data type of an existing entity', async () => {
    const profile = new Profile(await syncToken(await account()));
    const [nigori] = await profile.update([DataType.NIGORI], true);
    const [retyped] = await profile.commit([
      {
        idString: nigori!.idString,
        version: nigori!.version,
        name: 'Nigori',
        specifics: { specificsVariant: { case: 'bookmark', value: { fullTitle: 'x' } } },
      },
    ]);
    expect(retyped!.responseType).toBe(CommitResponse_ResponseType.INVALID_MESSAGE);
    // The account's store still serves both types.
    profile.markers.clear();
    expect(await profile.update([DataType.NIGORI])).toHaveLength(1);
    expect((await profile.update([DataType.BOOKMARKS])).length).toBeGreaterThan(0);
  });

  it('accepts passwords only end-to-end encrypted under a sync passphrase and stores only ciphertext (ADR-0021)', async () => {
    const accountId = await account();
    const [a, b] = [
      new Profile(await syncToken(accountId)),
      new Profile(await syncToken(accountId)),
    ];
    const [nigori] = await a.update([DataType.NIGORI, DataType.PASSWORDS], true);
    const secret = 'hunter2-plaintext-marker';
    const ciphertext = Buffer.from(`sealed:${randomUUID()}`).toString('base64');
    const encryptedPassword = {
      password: { encrypted: { keyName: 'custom-key', blob: ciphertext } },
    };

    const [refused] = await a.commit([
      {
        idString: 'p1',
        version: 0n,
        clientTagHash: 'pw-tag-1',
        specifics: { specificsVariant: { case: 'password', value: encryptedPassword.password } },
      },
    ]);
    expect(refused!.responseType).toBe(CommitResponse_ResponseType.TRANSIENT_ERROR);
    expect(refused!.errorMessage).toBe('sync_passphrase_required');

    const [passphrase] = await a.commit([
      {
        idString: nigori!.idString,
        version: nigori!.version,
        specifics: {
          specificsVariant: {
            case: 'nigori',
            value: {
              passphraseType: NigoriSpecifics_PassphraseType.CUSTOM_PASSPHRASE,
              encryptEverything: true,
              encryptionKeybag: { keyName: 'custom-key', blob: 'a2V5YmFn' },
            },
          },
        },
      },
    ]);
    expect(passphrase!.responseType).toBe(CommitResponse_ResponseType.SUCCESS);

    const [plaintext, withClientData, accepted] = await a.commit([
      {
        idString: 'p2',
        version: 0n,
        clientTagHash: 'pw-tag-2',
        specifics: {
          specificsVariant: {
            case: 'password',
            value: {
              unencryptedMetadata: { url: 'https://bank.test' },
              encrypted: { keyName: 'custom-key', blob: ciphertext },
            },
          },
        },
      },
      {
        idString: 'p3',
        version: 0n,
        clientTagHash: 'pw-tag-3',
        specifics: {
          specificsVariant: {
            case: 'password',
            value: { clientOnlyEncryptedData: { passwordValue: secret, usernameValue: 'ada' } },
          },
        },
      },
      {
        idString: 'p4',
        version: 0n,
        clientTagHash: 'pw-tag-4',
        specifics: { specificsVariant: { case: 'password', value: encryptedPassword.password } },
      },
    ]);
    expect(plaintext!.responseType).toBe(CommitResponse_ResponseType.TRANSIENT_ERROR);
    expect(withClientData!.responseType).toBe(CommitResponse_ResponseType.TRANSIENT_ERROR);
    expect(accepted!.responseType).toBe(CommitResponse_ResponseType.SUCCESS);
    expect(accepted!.idString).toBe(`${DataType.PASSWORDS}_pw-tag-4`);

    const passwords = (await b.update([DataType.NIGORI, DataType.PASSWORDS])).filter(
      (e) => e.specifics?.specificsVariant.case === 'password',
    );
    expect(passwords).toHaveLength(1);
    const received = passwords[0]!.specifics!.specificsVariant;
    expect(received.case === 'password' && received.value.encrypted?.blob).toBe(ciphertext);

    const db = t.app.get<Database>(DATABASE);
    const stored = await db
      .select()
      .from(syncEntities)
      .where(
        and(eq(syncEntities.accountId, accountId), eq(syncEntities.dataType, DataType.PASSWORDS)),
      );
    expect(stored).toHaveLength(1);
    const specifics = fromBinary(EntitySpecificsSchema, stored[0]!.specifics).specificsVariant;
    expect(specifics.case === 'password' && specifics.value.encrypted?.blob).toBe(ciphertext);
    expect(
      specifics.case === 'password' && specifics.value.clientOnlyEncryptedData,
    ).toBeUndefined();
    const everything = await db
      .select()
      .from(syncEntities)
      .where(eq(syncEntities.accountId, accountId));
    for (const row of everything) expect(row.specifics.toString('latin1')).not.toContain(secret);

    // Wrapped types (Wi-Fi) must use EntitySpecifics.encrypted; the passphrase cannot be dropped.
    const [wifiPlain, wifiSealed] = await a.commit([
      {
        idString: 'w1',
        version: 0n,
        clientTagHash: 'wifi-1',
        specifics: {
          specificsVariant: {
            case: 'wifiConfiguration',
            value: {
              hexSsid: new TextEncoder().encode('486f6d65'),
              passphrase: new TextEncoder().encode(secret),
            },
          },
        },
      },
      {
        idString: 'w2',
        version: 0n,
        clientTagHash: 'wifi-2',
        specifics: {
          encrypted: { keyName: 'custom-key', blob: ciphertext },
          specificsVariant: { case: 'wifiConfiguration', value: {} },
        },
      },
    ]);
    expect(wifiPlain!.responseType).toBe(CommitResponse_ResponseType.TRANSIENT_ERROR);
    expect(wifiSealed!.responseType).toBe(CommitResponse_ResponseType.SUCCESS);
    const currentNigori = (
      await db
        .select()
        .from(syncEntities)
        .where(
          and(eq(syncEntities.accountId, accountId), eq(syncEntities.dataType, DataType.NIGORI)),
        )
    )[0]!;
    const [downgrade] = await a.commit([
      {
        idString: currentNigori.idString,
        version: currentNigori.version,
        specifics: {
          specificsVariant: {
            case: 'nigori',
            value: { passphraseType: NigoriSpecifics_PassphraseType.KEYSTORE_PASSPHRASE },
          },
        },
      },
    ]);
    expect(downgrade!.responseType).toBe(CommitResponse_ResponseType.INVALID_MESSAGE);
  });

  it('keeps Nexus types it does not know byte for byte (ADR-0013)', async () => {
    const accountId = await account();
    const [a, b] = [
      new Profile(await syncToken(accountId)),
      new Profile(await syncToken(accountId)),
    ];
    await a.update([DataType.NIGORI], true);
    // Field 500000001 (collections), length-delimited, payload "col".
    const tag: number[] = [];
    for (let value = DataType.DANACO_NEXUS_1_COLLECTIONS * 8 + 2; ; value = Math.floor(value / 128)) {
      if (value < 0x80) {
        tag.push(value);
        break;
      }
      tag.push((value % 128) | 0x80);
    }
    const collection = new Uint8Array([...tag, 3, 0x63, 0x6f, 0x6c]);
    const specifics = fromBinary(EntitySpecificsSchema, collection);
    const [saved] = await a.commit([
      { idString: 'n1', version: 0n, clientTagHash: 'col-1', specifics },
    ]);
    expect(saved!.responseType).toBe(CommitResponse_ResponseType.SUCCESS);
    expect(saved!.idString).toBe(`${DataType.DANACO_NEXUS_1_COLLECTIONS}_col-1`);
    const [received] = await b.update([DataType.DANACO_NEXUS_1_COLLECTIONS]);
    expect(toBinary(EntitySpecificsSchema, received!.specifics!)).toEqual(collection);
    const [invalid] = await a.commit([{ idString: 'n2', version: 0n, specifics: {} }]);
    expect(invalid!.responseType).toBe(CommitResponse_ResponseType.INVALID_MESSAGE);
  });

  it('pages large downloads and restarts the epoch after clearing server data', async () => {
    const accountId = await account();
    const a = new Profile(await syncToken(accountId));
    await a.update([DataType.NIGORI], true);
    const PREFERENCES = 37702;
    const results = await a.commit(
      Array.from({ length: GET_UPDATES_BATCH + 5 }, (_, i) => ({
        idString: `pref-${i}`,
        version: 0n,
        clientTagHash: `pref-${i}`,
        specifics: {
          specificsVariant: {
            case: 'preference' as const,
            value: { name: `nexus.pref.${i}`, value: String(i) },
          },
        },
      })),
    );
    expect(results.every((r) => r.responseType === CommitResponse_ResponseType.SUCCESS)).toBe(true);
    const fresh = new Profile(a.token);
    const { response } = await fresh.send({
      messageContents: ClientToServerMessage_Contents.GET_UPDATES,
      getUpdates: {
        fromProgressMarker: [
          { dataTypeId: PREFERENCES, token: new Uint8Array() },
          { dataTypeId: DataType.NIGORI, token: encodeToken(0n) },
        ],
      },
    });
    expect(response!.getUpdates!.entries).toHaveLength(GET_UPDATES_BATCH);
    expect(response!.getUpdates!.changesRemaining).toBe(5n + 1n);
    const second = await fresh.update([PREFERENCES]);
    expect(second.length).toBeGreaterThanOrEqual(1);

    const old = a.birthday;
    const cleared = await a.send({
      messageContents: ClientToServerMessage_Contents.CLEAR_SERVER_DATA,
      clearServerData: {},
    });
    expect(cleared.response!.storeBirthday).not.toBe(old);
    const stale = await fresh.send(
      { messageContents: ClientToServerMessage_Contents.GET_UPDATES, getUpdates: {} },
      old,
    );
    expect(stale.response!.errorCode).toBe(SyncEnums_ErrorType.NOT_MY_BIRTHDAY);
    const restarted = new Profile(a.token);
    expect(await restarted.update([PREFERENCES])).toEqual([]);
    const unsupported = await restarted.send({
      messageContents: ClientToServerMessage_Contents.DEPRECATED_3,
    });
    expect(unsupported.response!.errorCode).toBe(SyncEnums_ErrorType.TRANSIENT_ERROR);
  });

  it('lists sync data of an account and clears it', async () => {
    const portal = await AccountClient.create(t, 'Portal');
    expect((await portal.request('GET', '/v1/me/sync')).json).toEqual({ types: [] });
    expect((await portal.request('DELETE', '/v1/me/sync')).status).toBe(204);

    const profile = new Profile(await syncToken(portal.accountId));
    const folders = await profile.update([DataType.NIGORI, DataType.BOOKMARKS], true);
    const bar = folders.find((f) => f.serverDefinedUniqueTag === 'bookmark_bar')!;
    await profile.commit([
      {
        idString: 'b1',
        parentIdString: bar.idString,
        version: 0n,
        specifics: { specificsVariant: { case: 'bookmark', value: { url: 'https://a.test' } } },
      },
    ]);
    expect((await portal.request('GET', '/v1/me/sync')).json).toEqual({
      types: [{ dataType: DataType.BOOKMARKS, items: 1 }],
    });
    const before = profile.birthday;
    expect((await portal.request('DELETE', '/v1/me/sync')).status).toBe(204);
    expect((await portal.request('GET', '/v1/me/sync')).json).toEqual({ types: [] });
    const stale = await profile.send(
      { messageContents: ClientToServerMessage_Contents.GET_UPDATES, getUpdates: {} },
      before,
    );
    expect(stale.response!.errorCode).toBe(SyncEnums_ErrorType.NOT_MY_BIRTHDAY);
  });

  it('requires a sync token and a protobuf body', async () => {
    const accountId = await account();
    expect(
      (
        await new Profile(await syncToken(accountId, 'account', [SYNC_SCOPE])).send({
          messageContents: ClientToServerMessage_Contents.GET_UPDATES,
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await new Profile(await syncToken(accountId, 'sync', ['openid'])).send({
          messageContents: ClientToServerMessage_Contents.GET_UPDATES,
        })
      ).status,
    ).toBe(403);
    const res = await sync.inject({
      method: 'POST',
      url: '/chrome-sync/command/',
      payload: Buffer.from([0xff, 0xff, 0xff]),
      headers: {
        'content-type': 'application/octet-stream',
        authorization: `Bearer ${await syncToken(accountId)}`,
      },
    });
    expect(res.statusCode).toBe(422);
    // A gzip bomb (tens of kilobytes that inflate past the body limit) is refused, not inflated.
    const bomb = await sync.inject({
      method: 'POST',
      url: '/chrome-sync/command/',
      payload: gzipSync(Buffer.alloc(SYNC_BODY_LIMIT + 1)),
      headers: {
        'content-type': 'application/octet-stream',
        'content-encoding': 'gzip',
        authorization: `Bearer ${await syncToken(accountId)}`,
      },
    });
    expect(bomb.statusCode).toBe(422);
    const health = await sync.inject({ method: 'GET', url: '/health/ready' });
    expect(health.statusCode).toBe(200);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
