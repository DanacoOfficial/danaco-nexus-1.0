// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/integration/family.test.ts
// Responsibility:   Implements family.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { create, fromBinary, toBinary, type MessageInitShape } from '@bufbuild/protobuf';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE, type Database } from '../../src/database/db';
import { familyFilters } from '../../src/database/schema';
import {
  ClientToServerMessage_Contents,
  ClientToServerMessageSchema,
  ClientToServerResponseSchema,
} from '../../src/proto/generated/components/sync/protocol/sync_pb';
import { DataType } from '../../src/sync/data-types';
import { SYNC_SCOPE } from '../../src/sync/sync.controller';
import { createSyncApp } from '../../src/sync/sync.module';
import { TokensService } from '../../src/tokens/tokens.service';
import { AccountClient, startApp, type TestApp } from '../support/app';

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

async function syncCall(
  accountId: string,
  message: MessageInitShape<typeof ClientToServerMessageSchema>,
) {
  const tokens = t.app.get(TokensService);
  const { sessionId } = await tokens.createSession(accountId, 'nexus-browser', ['pwd'], {
    ip: '10.0.0.2',
    userAgent: 'NexusOne/154',
  });
  const { accessToken } = await tokens.issueAccessToken(
    accountId,
    sessionId,
    'sync',
    [SYNC_SCOPE],
    ['pwd'],
  );
  const res = await sync.inject({
    method: 'POST',
    url: '/chrome-sync/command/?client=Nexus+One&client_id=test',
    payload: Buffer.from(
      toBinary(
        ClientToServerMessageSchema,
        create(ClientToServerMessageSchema, { share: '', ...message }),
      ),
    ),
    headers: {
      'content-type': 'application/octet-stream',
      authorization: `Bearer ${accessToken}`,
    },
  });
  return fromBinary(ClientToServerResponseSchema, res.rawPayload);
}

async function preferenceNames(accountId: string): Promise<string[]> {
  const response = await syncCall(accountId, {
    messageContents: ClientToServerMessage_Contents.GET_UPDATES,
    getUpdates: {
      fromProgressMarker: [{ dataTypeId: DataType.PREFERENCES, token: new Uint8Array() }],
    },
  });
  return response.getUpdates!.entries.flatMap((e) =>
    e.specifics?.specificsVariant.case === 'preference'
      ? [e.specifics.specificsVariant.value.name]
      : [],
  );
}

describe('former family API (ADR-0059)', () => {
  it('answers writes with 410 Problem Details', async () => {
    const parent = await AccountClient.create(t, 'Parent');
    const childId = parent.accountId;
    const calls: [string, string, unknown?][] = [
      ['POST', '/v1/me/family/invites'],
      ['POST', '/v1/me/family/accept', { code: 'ABCDEFGHJK' }],
      [
        'PUT',
        `/v1/me/family/children/${childId}/filter`,
        { mode: 'blocklist', allowedHosts: [], blockedHosts: [] },
      ],
      ['DELETE', `/v1/me/family/children/${childId}`],
    ];
    for (const [method, url, body] of calls) {
      const res = await parent.request(method, url, body);
      expect(res.status, `${method} ${url}`).toBe(410);
      expect(res.json.code).toBe('family_moved');
      expect(res.json.status).toBe(410);
    }
  });

  it('answers reads with an empty state', async () => {
    const account = await AccountClient.create(t, 'Reader');
    for (const path of ['/v1/me/family/children', '/v1/me/family/parents']) {
      const res = await account.request('GET', path);
      expect(res.status).toBe(200);
      expect(res.json).toEqual({ items: [] });
    }
  });

  it('no longer writes the filter of an old family into the sync store', async () => {
    const child = await AccountClient.create(t, 'Child');
    const db = t.app.get<Database>(DATABASE);
    await db
      .insert(familyFilters)
      .values({ childAccountId: child.accountId, mode: 'allowlist', allowedHosts: ['a.example'] });

    expect(await preferenceNames(child.accountId)).toEqual([]);
    expect((await child.request('DELETE', '/v1/me/sync')).status).toBe(204);
    expect(await preferenceNames(child.accountId)).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
