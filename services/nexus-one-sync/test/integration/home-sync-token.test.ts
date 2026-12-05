// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/integration/home-sync-token.test.ts
// Responsibility:   Implements home-sync-token.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { generateKeyPair } from 'jose';
import { randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccountsService } from '../../src/accounts/accounts.service';
import { HomeIdentityService } from '../../src/home/home-identity.service';
import {
  ClientToServerMessage_Contents,
  ClientToServerMessageSchema,
  ClientToServerResponseSchema,
} from '../../src/proto/generated/components/sync/protocol/sync_pb';
import { SyncEnums_ErrorType } from '../../src/proto/generated/components/sync/protocol/sync_enums_pb';
import { createSyncApp } from '../../src/sync/sync.module';
import { TokensService } from '../../src/tokens/tokens.service';
import { startApp, uniqueEmail, type TestApp } from '../support/app';
import { FakeHome, HOME_APP_KEY } from '../support/home';
import { homeSignIn, postToken } from '../support/home-session';

const META = { ip: '10.0.0.1', userAgent: 'NexusOne/154' };
const SYNC_SECRET = randomBytes(32).toString('base64url');
const EVENTS_SECRET = randomBytes(32).toString('base64url');

let home: FakeHome;
let t: TestApp;
let sync: NestFastifyApplication;
let withoutHome: NestFastifyApplication;

beforeAll(async () => {
  home = await new FakeHome().start();
  t = await startApp({
    DANACO_NEXUS_1_HOME_ISSUER: home.issuer,
    DANACO_NEXUS_1_HOME_APP_KEY: HOME_APP_KEY,
    DANACO_NEXUS_1_ONE_SYNC_SECRET: SYNC_SECRET,
    ZDARZENIA_KONTA_SEKRET: EVENTS_SECRET,
  });
  sync = await createSyncApp(t.config, undefined, t.clock);
  await sync.init();
  await sync.getHttpAdapter().getInstance().ready();
  withoutHome = await createSyncApp(
    { ...t.config, DANACO_NEXUS_1_HOME_ISSUER: undefined },
    undefined,
    t.clock,
  );
  await withoutHome.init();
  await withoutHome.getHttpAdapter().getInstance().ready();
});
afterAll(async () => {
  await withoutHome.close();
  await sync.close();
  await t.close();
  await home.stop();
});

async function getUpdates(app: NestFastifyApplication, token: string) {
  const body = toBinary(
    ClientToServerMessageSchema,
    create(ClientToServerMessageSchema, {
      share: '',
      messageContents: ClientToServerMessage_Contents.GET_UPDATES,
      getUpdates: { fromProgressMarker: [] },
    }),
  );
  const res = await app.inject({
    method: 'POST',
    url: '/chrome-sync/command/?client=Nexus+One&client_id=test',
    payload: gzipSync(body),
    headers: {
      'content-type': 'application/octet-stream',
      'content-encoding': 'gzip',
      authorization: `Bearer ${token}`,
    },
  });
  return res;
}

/** A Home account that signed in to Nexus One once, so a local account carries its sub. */
async function linkedUser() {
  const sub = crypto.randomUUID();
  const email = uniqueEmail('sync-home');
  home.addAccount(sub, { email });
  const account = await t.app
    .get(HomeIdentityService)
    .resolveAccount({ subject: sub, email, emailVerified: true, name: 'Ala' }, META);
  return { sub, accountId: account.id };
}

describe('Sync accepts access tokens of Nexus Home', () => {
  it('serves a Home token for nexus-one-sync of a linked account', async () => {
    const user = await linkedUser();
    const res = await getUpdates(sync, await home.syncToken(user.sub));
    expect(res.statusCode).toBe(200);
    const response = fromBinary(ClientToServerResponseSchema, res.rawPayload);
    expect(response.errorCode).toBe(SyncEnums_ErrorType.SUCCESS);
    expect(response.storeBirthday).not.toBe('');
  });

  it('refuses a person who never signed in to Nexus One', async () => {
    const sub = crypto.randomUUID();
    home.addAccount(sub);
    const res = await getUpdates(sync, await home.syncToken(sub));
    expect(res.statusCode).toBe(403);
    expect(res.json().code).toBe('account_not_linked');
  });

  it('refuses tokens for another audience, without the scope, forged, expired and from elsewhere', async () => {
    const user = await linkedUser();
    expect(
      (await getUpdates(sync, await home.syncToken(user.sub, { audience: 'nexus-api' })))
        .statusCode,
    ).toBe(401);
    expect(
      (await getUpdates(sync, await home.syncToken(user.sub, { scope: 'nexus.assistant' })))
        .statusCode,
    ).toBe(403);
    const bare = await home.sign({ sub: user.sub }, 'nexus-one-sync');
    expect((await getUpdates(sync, bare)).statusCode).toBe(403);
    const { privateKey } = await generateKeyPair('ES256');
    const forged = await home.sign({ sub: user.sub, scope: 'nexus.sync' }, 'nexus-one-sync', {
      key: privateKey,
    });
    expect((await getUpdates(sync, forged)).statusCode).toBe(401);
    const expired = await home.sign({ sub: user.sub, scope: 'nexus.sync' }, 'nexus-one-sync', {
      expiresIn: '-1m',
    });
    const outcome = await getUpdates(sync, expired);
    expect(outcome.statusCode).toBe(401);
    expect(outcome.json().code).toBe('token_expired');
    const foreign = await home.sign({ sub: user.sub, scope: 'nexus.sync' }, 'nexus-one-sync', {
      issuer: 'https://elsewhere.example',
    });
    expect((await getUpdates(sync, foreign)).statusCode).toBe(401);
    const idTyped = await home.sign({ sub: user.sub, scope: 'nexus.sync' }, 'nexus-one-sync', {
      typ: 'JWT',
    });
    expect((await getUpdates(sync, idTyped)).statusCode).toBe(401);
    expect((await getUpdates(sync, 'to-nie-jest-jwt')).statusCode).toBe(401);
  });

  it('keeps refusing Home tokens where Home is not configured', async () => {
    const user = await linkedUser();
    expect((await getUpdates(withoutHome, await home.syncToken(user.sub))).statusCode).toBe(401);
  });

  it('still serves the account that signed in locally', async () => {
    const account = await t.app
      .get(AccountsService)
      .createExternal(
        { email: uniqueEmail('local'), displayName: 'Local', locale: 'en' },
        META,
        'test',
      );
    const tokens = t.app.get(TokensService);
    const { sessionId } = await tokens.createSession(account.id, 'nexus-browser', ['ext'], META);
    const { accessToken } = await tokens.issueAccessToken(
      account.id,
      sessionId,
      'sync',
      ['https://www.googleapis.com/auth/chromesync'],
      ['ext'],
    );
    expect((await getUpdates(sync, accessToken)).statusCode).toBe(200);
  });

  it('stops serving the access token of a session Home has stopped vouching for', async () => {
    const user = await homeSignIn(t, home);
    const syncScope = 'https://www.googleapis.com/auth/chromesync';
    const refresh = (scope: string) =>
      postToken(t, {
        grant_type: 'refresh_token',
        client_id: 'nexus-browser',
        refresh_token: user.refreshToken,
        scope,
      });
    const issued = (await refresh(syncScope)).json.access_token as string;
    expect((await getUpdates(sync, issued)).statusCode).toBe(200);
    home.accounts.get(user.sub)!.active = false;
    expect((await refresh(syncScope)).json.error).toBe('invalid_grant');
    const after = await getUpdates(sync, issued);
    expect(after.statusCode).toBe(401);
    expect(after.json().code).toBe('session_revoked');
  });
});

describe('Sync and the deletion of a Home account', () => {
  const deleteRequest = (sub: string) =>
    sync.inject({
      method: 'POST',
      url: `/wewnetrzne/konta/${sub}/usun`,
      headers: { 'x-nexus-one-sekret': SYNC_SECRET },
    });
  const deletedEvent = (sub: string) =>
    sync.inject({
      method: 'POST',
      url: '/wewnetrzne/zdarzenia-konta',
      headers: { 'x-nexus-sekret': EVENTS_SECRET },
      payload: {
        id: crypto.randomUUID(),
        zdarzenie: 'konto_usuniete',
        sub,
        czas: new Date().toISOString(),
      },
    });

  it('answers 401 to the token of a linked account from the deletion on', async () => {
    const user = await linkedUser();
    const token = await home.syncToken(user.sub);
    expect((await getUpdates(sync, token)).statusCode).toBe(200);
    expect((await deleteRequest(user.sub)).statusCode).toBe(204);
    const after = await getUpdates(sync, token);
    expect(after.statusCode).toBe(401);
    expect(after.json().code).toBe('token_revoked');
  });

  it('answers 401, not 403, to the token of an account that never signed in here', async () => {
    for (const remove of [deleteRequest, deletedEvent]) {
      const sub = crypto.randomUUID();
      home.addAccount(sub);
      const token = await home.syncToken(sub);
      expect((await getUpdates(sync, token)).json().code).toBe('account_not_linked');
      expect((await remove(sub.toUpperCase())).statusCode).toBe(204);
      const after = await getUpdates(sync, token);
      expect(after.statusCode).toBe(401);
      expect(after.json().code).toBe('token_revoked');
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
