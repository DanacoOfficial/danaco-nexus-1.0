import { create, fromBinary, toBinary, type MessageInitShape } from '@bufbuild/protobuf';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE, type Database } from '../../src/database/db';
import { familyInvites } from '../../src/database/schema';
import { INVITE_TTL_MS } from '../../src/family/family.service';
import { NigoriSpecifics_PassphraseType } from '../../src/proto/generated/components/sync/protocol/nigori_specifics_pb';
import type { SyncEntity } from '../../src/proto/generated/components/sync/protocol/sync_entity_pb';
import {
  ClientToServerMessage_Contents,
  ClientToServerMessageSchema,
  ClientToServerResponseSchema,
  CommitResponse_ResponseType,
} from '../../src/proto/generated/components/sync/protocol/sync_pb';
import { DataType } from '../../src/sync/data-types';
import { preferenceTagHash } from '../../src/sync/family-prefs';
import { SYNC_SCOPE } from '../../src/sync/sync.controller';
import { createSyncApp } from '../../src/sync/sync.module';
import { TokensService } from '../../src/tokens/tokens.service';
import { PortalClient, startApp, uniqueEmail, type TestApp } from '../support/app';

let t: TestApp;
let sync: NestFastifyApplication;
const PASSWORD = 'correct horse battery staple';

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

async function user(name: string) {
  const email = uniqueEmail(name);
  const client = new PortalClient(t.app);
  await client.request('POST', '/v1/auth/register', {
    email,
    password: PASSWORD,
    displayName: name,
  });
  await client.request('POST', '/v1/auth/verify-email', { token: t.mailbox.token(email) });
  const login = await client.request('POST', '/v1/auth/login', { email, password: PASSWORD });
  return { client, accountId: login.json.accountId as string };
}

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

async function preferences(accountId: string): Promise<Map<string, SyncEntity>> {
  const response = await syncCall(accountId, {
    messageContents: ClientToServerMessage_Contents.GET_UPDATES,
    getUpdates: {
      fromProgressMarker: [{ dataTypeId: DataType.PREFERENCES, token: new Uint8Array() }],
    },
  });
  return new Map(
    response.getUpdates!.entries.map((e) => [
      e.specifics?.specificsVariant.case === 'preference'
        ? e.specifics.specificsVariant.value.name
        : '',
      e,
    ]),
  );
}

const prefValue = (entity: SyncEntity | undefined) =>
  entity?.specifics?.specificsVariant.case === 'preference'
    ? JSON.parse(entity.specifics.specificsVariant.value.value)
    : undefined;

const filterUrl = (childId: string) => `/v1/me/family/children/${childId}/filter`;

describe('family (ADR-0033)', () => {
  it('links a child and delivers the filter through the child sync store', async () => {
    const parent = await user('parent');
    const child = await user('child');

    const invite = await parent.client.request('POST', '/v1/me/family/invites');
    expect(invite.status).toBe(201);
    expect(invite.json.code).toMatch(/^[A-Z2-9]{10}$/);

    const own = await parent.client.request('POST', '/v1/me/family/accept', {
      code: invite.json.code,
    });
    expect(own.status).toBe(409);
    const accepted = await child.client.request('POST', '/v1/me/family/accept', {
      code: invite.json.code.toLowerCase(),
    });
    expect(accepted.status).toBe(204);
    const reused = await child.client.request('POST', '/v1/me/family/accept', {
      code: invite.json.code,
    });
    expect(reused.status).toBe(404);

    const parents = await child.client.request('GET', '/v1/me/family/parents');
    expect(parents.json.items).toEqual([{ accountId: parent.accountId, displayName: 'parent' }]);
    expect((await parent.client.request('GET', '/v1/me/family/parents')).json.items).toEqual([]);
    const children = await parent.client.request('GET', '/v1/me/family/children');
    expect(children.json.items).toEqual([
      expect.objectContaining({
        accountId: child.accountId,
        displayName: 'child',
        filter: { mode: 'blocklist', allowedHosts: [], blockedHosts: [] },
      }),
    ]);

    // Linking alone makes the child's profiles family profiles.
    let prefs = await preferences(child.accountId);
    expect(prefValue(prefs.get('nexus.profile.kind'))).toBe('family');
    expect(prefs.get('nexus.profile.kind')!.clientTagHash).toBe(
      preferenceTagHash('nexus.profile.kind'),
    );

    const bad = await parent.client.request('PUT', filterUrl(child.accountId), {
      mode: 'blocklist',
      allowedHosts: [],
      blockedHosts: ['not a host', '10.0.0.1'],
    });
    expect(bad.status).toBe(422);
    const empty = await parent.client.request('PUT', filterUrl(child.accountId), {
      mode: 'allowlist',
      allowedHosts: [],
      blockedHosts: [],
    });
    expect(empty.status).toBe(422);

    const set = await parent.client.request('PUT', filterUrl(child.accountId), {
      mode: 'allowlist',
      allowedHosts: ['https://WWW.Kids.example/path', 'school.example:443', 'kids.example'],
      blockedHosts: [],
    });
    expect(set.status).toBe(200);
    expect(set.json).toEqual({
      mode: 'allowlist',
      allowedHosts: ['kids.example', 'school.example'],
      blockedHosts: [],
    });
    prefs = await preferences(child.accountId);
    expect(prefValue(prefs.get('nexus.family.filter_mode'))).toBe('allowlist');
    expect(prefValue(prefs.get('nexus.family.allowed_hosts'))).toEqual([
      'kids.example',
      'school.example',
    ]);

    // The child's browser cannot change or delete a managed pref.
    const mode = prefs.get('nexus.family.filter_mode')!;
    const commit = await syncCall(child.accountId, {
      messageContents: ClientToServerMessage_Contents.COMMIT,
      commit: {
        cacheGuid: 'child-device',
        entries: [
          {
            idString: mode.idString,
            clientTagHash: mode.clientTagHash,
            version: mode.version,
            deleted: true,
            specifics: {
              specificsVariant: {
                case: 'preference',
                value: { name: 'nexus.family.filter_mode', value: '"blocklist"' },
              },
            },
          },
        ],
      },
    });
    expect(commit.commit!.entryresponse[0]!.responseType).toBe(
      CommitResponse_ResponseType.CONFLICT,
    );
    // The rejected pref comes back with a newer version, so the device re-downloads it.
    const again = await preferences(child.accountId);
    expect(again.get('nexus.family.filter_mode')!.version).toBeGreaterThan(mode.version);
    expect(again.get('nexus.family.filter_mode')!.deleted).toBe(false);
    expect(prefValue(again.get('nexus.family.filter_mode'))).toBe('allowlist');

    // Clearing sync data (portal or browser) brings the filter back from the source of truth.
    expect((await child.client.request('DELETE', '/v1/me/sync')).status).toBe(204);
    prefs = await preferences(child.accountId);
    expect(prefValue(prefs.get('nexus.family.filter_mode'))).toBe('allowlist');

    // Other accounts can neither see nor change the child.
    const stranger = await user('stranger');
    const foreign = await stranger.client.request('PUT', filterUrl(child.accountId), {
      mode: 'blocklist',
      allowedHosts: [],
      blockedHosts: [],
    });
    expect(foreign.status).toBe(404);
    const foreignDelete = await stranger.client.request(
      'DELETE',
      `/v1/me/family/children/${child.accountId}`,
    );
    expect(foreignDelete.status).toBe(404);

    // A parent cannot become the child of their own child.
    const back = await child.client.request('POST', '/v1/me/family/invites');
    const loop = await parent.client.request('POST', '/v1/me/family/accept', {
      code: back.json.code,
    });
    expect(loop.status).toBe(409);

    const removed = await parent.client.request(
      'DELETE',
      `/v1/me/family/children/${child.accountId}`,
    );
    expect(removed.status).toBe(204);
    expect((await parent.client.request('GET', '/v1/me/family/children')).json.items).toEqual([]);
  });

  it('rejects expired invitations and filters it cannot deliver', async () => {
    const parent = await user('parent2');
    const child = await user('child2');
    const invite = await parent.client.request('POST', '/v1/me/family/invites');
    const db = t.app.get<Database>(DATABASE);
    await db
      .update(familyInvites)
      .set({ expiresAt: new Date(t.clock.now().getTime() - INVITE_TTL_MS) })
      .where(eq(familyInvites.parentAccountId, parent.accountId));
    const expired = await child.client.request('POST', '/v1/me/family/accept', {
      code: invite.json.code,
    });
    expect(expired.status).toBe(404);

    const fresh = await parent.client.request('POST', '/v1/me/family/invites');
    await child.client.request('POST', '/v1/me/family/accept', { code: fresh.json.code });

    // A sync passphrase keeps the server from writing readable prefs.
    const nigori = (
      await syncCall(child.accountId, {
        messageContents: ClientToServerMessage_Contents.GET_UPDATES,
        getUpdates: {
          fromProgressMarker: [{ dataTypeId: DataType.NIGORI, token: new Uint8Array() }],
        },
      })
    ).getUpdates!.entries[0]!;
    await syncCall(child.accountId, {
      messageContents: ClientToServerMessage_Contents.COMMIT,
      commit: {
        cacheGuid: 'child',
        entries: [
          {
            idString: nigori.idString,
            version: nigori.version,
            specifics: {
              specificsVariant: {
                case: 'nigori',
                value: { passphraseType: NigoriSpecifics_PassphraseType.CUSTOM_PASSPHRASE },
              },
            },
          },
        ],
      },
    });
    const blocked = await parent.client.request('PUT', filterUrl(child.accountId), {
      mode: 'blocklist',
      allowedHosts: [],
      blockedHosts: ['games.example'],
    });
    expect(blocked.status).toBe(409);
    expect(blocked.json.code).toBe('sync_passphrase_set');

    // Joining another family is refused for the same reason.
    const other = await user('parent3');
    const invite3 = await other.client.request('POST', '/v1/me/family/invites');
    const joined = await child.client.request('POST', '/v1/me/family/accept', {
      code: invite3.json.code,
    });
    expect(joined.status).toBe(409);
    expect(joined.json.code).toBe('sync_passphrase_set');
  });
});
