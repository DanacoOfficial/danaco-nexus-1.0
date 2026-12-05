// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/sync/sync.service.ts
// Responsibility:   Implements sync.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import { Inject, Injectable } from '@nestjs/common';
import type { Keyring } from '@nexus/service-kit';
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { randomBytes, randomUUID } from 'node:crypto';
import { Clock } from '../common/clock.js';
import { DATABASE, type Database } from '../database/db.js';
import { devices, syncEntities, syncStores } from '../database/schema.js';
import { KEYRING } from '../keys/signing-keys.service.js';
import {
  type EntitySpecifics,
  EntitySpecificsSchema,
} from '../proto/generated/components/sync/protocol/entity_specifics_pb.js';
import {
  type NigoriSpecifics,
  NigoriSpecifics_PassphraseType,
} from '../proto/generated/components/sync/protocol/nigori_specifics_pb.js';
import { SyncEnums_ErrorType } from '../proto/generated/components/sync/protocol/sync_enums_pb.js';
import {
  type SyncEntity,
  SyncEntitySchema,
} from '../proto/generated/components/sync/protocol/sync_entity_pb.js';
import {
  ClearServerDataResponseSchema,
  type ClientToServerMessage,
  ClientToServerMessage_Contents,
  type ClientToServerResponse,
  ClientToServerResponseSchema,
  type CommitMessage,
  type CommitResponse_EntryResponse,
  CommitResponse_EntryResponseSchema,
  CommitResponse_ResponseType,
  CommitResponseSchema,
  type GetUpdatesMessage,
  GetUpdatesResponseSchema,
} from '../proto/generated/components/sync/protocol/sync_pb.js';
import { DataTypeProgressMarkerSchema } from '../proto/generated/components/sync/protocol/data_type_progress_marker_pb.js';
import { UniquePositionSchema } from '../proto/generated/components/sync/protocol/unique_position_pb.js';
import {
  DataType,
  decodeToken,
  emptySpecifics,
  encodeToken,
  rootTag,
  SENSITIVE_TYPES,
  serverId,
  specificsShape,
} from './data-types.js';

/** Entities returned per GetUpdates; the client asks again while changes_remaining > 0. */
export const GET_UPDATES_BATCH = 500;
/** Keystore key length used by Chromium's own servers (loopback_server.cc kKeystoreKeyLength). */
const KEYSTORE_KEY_BYTES = 16;
const PERMANENT_BOOKMARK_FOLDERS = [
  ['bookmark_bar', 'Bookmark Bar'],
  ['other_bookmarks', 'Other Bookmarks'],
  ['synced_bookmarks', 'Synced Bookmarks'],
] as const;

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Row = typeof syncEntities.$inferSelect;
type Store = typeof syncStores.$inferSelect;

/**
 * Server side of the Chromium Sync protocol (ADR-0005), one store per account. Versions come from
 * a per-account counter taken under a row lock, so every change gets a unique, increasing version
 * and progress markers never skip a concurrent commit.
 */
@Injectable()
export class SyncService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(KEYRING) private readonly keyring: Keyring,
    private readonly clock: Clock,
  ) {}

  async handle(accountId: string, message: ClientToServerMessage): Promise<ClientToServerResponse> {
    return this.db.transaction(async (tx) => {
      const store = await this.lockStore(tx, accountId);
      const response = create(ClientToServerResponseSchema, { storeBirthday: store.birthday });
      if (message.storeBirthday && message.storeBirthday !== store.birthday) {
        response.errorCode = SyncEnums_ErrorType.NOT_MY_BIRTHDAY;
        response.errorMessage = 'Store birthday changed; clear local sync data';
        return response;
      }
      switch (message.messageContents) {
        case ClientToServerMessage_Contents.GET_UPDATES:
          response.getUpdates = await this.getUpdates(tx, store, message.getUpdates);
          break;
        case ClientToServerMessage_Contents.COMMIT:
          response.commit = await this.commit(tx, store, message.commit);
          break;
        case ClientToServerMessage_Contents.CLEAR_SERVER_DATA:
          response.storeBirthday = await this.clear(tx, accountId);
          response.clearServerData = create(ClearServerDataResponseSchema);
          break;
        default:
          response.errorCode = SyncEnums_ErrorType.TRANSIENT_ERROR;
          response.errorMessage = 'Unsupported message';
          return response;
      }
      response.errorCode = SyncEnums_ErrorType.SUCCESS;
      return response;
    });
  }

  /** Locks (creating on first contact) the account's store: birthday, version counter, keystore key. */
  private async lockStore(tx: Tx, accountId: string): Promise<Store> {
    await tx
      .insert(syncStores)
      .values({
        accountId,
        birthday: this.newBirthday(),
        keystoreKey: this.keyring.encrypt(
          randomBytes(KEYSTORE_KEY_BYTES),
          `sync_stores:${accountId}`,
        ),
      })
      .onConflictDoNothing();
    const [store] = await tx
      .select()
      .from(syncStores)
      .where(eq(syncStores.accountId, accountId))
      .for('update');
    const [nigori] = await tx
      .select({ id: syncEntities.idString })
      .from(syncEntities)
      .where(and(eq(syncEntities.accountId, accountId), eq(syncEntities.dataType, DataType.NIGORI)))
      .limit(1);
    if (!nigori) await this.createTopLevel(tx, store!, DataType.NIGORI);
    return store!;
  }

  private newBirthday(): string {
    return `${this.clock.now().getTime()}-${randomUUID()}`;
  }

  private async nextVersion(tx: Tx, store: Store): Promise<bigint> {
    const [row] = await tx
      .update(syncStores)
      .set({ nextVersion: sql`${syncStores.nextVersion} + 1` })
      .where(eq(syncStores.accountId, store.accountId))
      .returning({ version: syncStores.nextVersion });
    return row!.version - 1n;
  }

  private async createTopLevel(tx: Tx, store: Store, dataType: number): Promise<string> {
    const id = serverId(dataType, rootTag(dataType));
    const now = BigInt(this.clock.now().getTime());
    await tx.insert(syncEntities).values({
      accountId: store.accountId,
      idString: id,
      dataType,
      parentIdString: '0',
      serverDefinedUniqueTag: rootTag(dataType),
      version: await this.nextVersion(tx, store),
      ctime: now,
      mtime: now,
      name: rootTag(dataType),
      folder: true,
      specifics: emptySpecifics(dataType),
    });
    return id;
  }

  /** Bookmark permanent folders, created when a client first asks for bookmarks. */
  private async ensureBookmarkFolders(tx: Tx, store: Store): Promise<void> {
    const rootId = serverId(DataType.BOOKMARKS, rootTag(DataType.BOOKMARKS));
    const existing = await tx
      .select({ id: syncEntities.idString })
      .from(syncEntities)
      .where(
        and(
          eq(syncEntities.accountId, store.accountId),
          eq(syncEntities.dataType, DataType.BOOKMARKS),
          eq(syncEntities.folder, true),
        ),
      );
    const ids = new Set(existing.map((e) => e.id));
    if (!ids.has(rootId)) await this.createTopLevel(tx, store, DataType.BOOKMARKS);
    const now = BigInt(this.clock.now().getTime());
    for (const [tag, name] of PERMANENT_BOOKMARK_FOLDERS) {
      const id = serverId(DataType.BOOKMARKS, tag);
      if (ids.has(id)) continue;
      await tx.insert(syncEntities).values({
        accountId: store.accountId,
        idString: id,
        dataType: DataType.BOOKMARKS,
        parentIdString: rootId,
        serverDefinedUniqueTag: tag,
        version: await this.nextVersion(tx, store),
        ctime: now,
        mtime: now,
        name,
        folder: true,
        specifics: emptySpecifics(DataType.BOOKMARKS),
      });
    }
  }

  private async getUpdates(tx: Tx, store: Store, request: GetUpdatesMessage | undefined) {
    const response = create(GetUpdatesResponseSchema, { changesRemaining: 0n });
    let budget = GET_UPDATES_BATCH;
    let remaining = 0n;
    for (const marker of request?.fromProgressMarker ?? []) {
      const since = decodeToken(marker.token);
      if (marker.dataTypeId === DataType.BOOKMARKS && since === 0n)
        await this.ensureBookmarkFolders(tx, store);
      const rows = await tx
        .select()
        .from(syncEntities)
        .where(
          and(
            eq(syncEntities.accountId, store.accountId),
            eq(syncEntities.dataType, marker.dataTypeId),
            gt(syncEntities.version, since),
          ),
        )
        .orderBy(asc(syncEntities.version))
        .limit(budget + 1);
      const sent = rows.slice(0, budget);
      if (rows.length > budget) {
        const [{ count }] = (await tx
          .select({ count: sql<string>`count(*)` })
          .from(syncEntities)
          .where(
            and(
              eq(syncEntities.accountId, store.accountId),
              eq(syncEntities.dataType, marker.dataTypeId),
              gt(syncEntities.version, since),
            ),
          )) as [{ count: string }];
        remaining += BigInt(count) - BigInt(sent.length);
      }
      budget -= sent.length;
      response.entries.push(...sent.map(toProto));
      const newest = sent.at(-1)?.version ?? since;
      response.newProgressMarker.push(
        create(DataTypeProgressMarkerSchema, {
          dataTypeId: marker.dataTypeId,
          token: encodeToken(newest),
        }),
      );
    }
    response.changesRemaining = remaining;
    const sendsKeystoreNigori = response.entries.some(
      (e) =>
        e.specifics?.specificsVariant.case === 'nigori' &&
        e.specifics.specificsVariant.value.passphraseType ===
          NigoriSpecifics_PassphraseType.KEYSTORE_PASSPHRASE,
    );
    if (request?.needEncryptionKey || sendsKeystoreNigori) {
      response.encryptionKeys.push(
        this.keyring.decrypt(store.keystoreKey, `sync_stores:${store.accountId}`),
      );
    }
    return response;
  }

  private async commit(tx: Tx, store: Store, request: CommitMessage | undefined) {
    const response = create(CommitResponseSchema);
    const renamed = new Map<string, string>();
    const passphrase = await this.passphraseType(tx, store.accountId);
    for (const entity of request?.entries ?? []) {
      const entry = await this.commitEntity(
        tx,
        store,
        entity,
        renamed,
        request?.cacheGuid ?? '',
        passphrase,
      );
      response.entryresponse.push(entry);
    }
    return response;
  }

  private async passphraseType(tx: Tx, accountId: string): Promise<NigoriSpecifics_PassphraseType> {
    const [row] = await tx
      .select({ specifics: syncEntities.specifics })
      .from(syncEntities)
      .where(and(eq(syncEntities.accountId, accountId), eq(syncEntities.dataType, DataType.NIGORI)))
      .limit(1);
    return nigoriOf(row?.specifics)?.passphraseType ?? NigoriSpecifics_PassphraseType.UNKNOWN;
  }

  private async commitEntity(
    tx: Tx,
    store: Store,
    entity: SyncEntity,
    renamed: Map<string, string>,
    cacheGuid: string,
    passphrase: NigoriSpecifics_PassphraseType,
  ): Promise<CommitResponse_EntryResponse> {
    const reply = (
      responseType: CommitResponse_ResponseType,
      extra: { idString?: string; version?: bigint; errorMessage?: string } = {},
    ) => create(CommitResponse_EntryResponseSchema, { responseType, ...extra });
    const specificsBytes = toBinary(
      EntitySpecificsSchema,
      entity.specifics ?? create(EntitySpecificsSchema),
    );
    const { dataType, encrypted } = specificsShape(specificsBytes);
    if (dataType === undefined)
      return reply(CommitResponse_ResponseType.INVALID_MESSAGE, {
        errorMessage: 'Entity has no data type',
      });

    const sensitive = SENSITIVE_TYPES.has(dataType);
    if (
      sensitive &&
      (passphrase !== NigoriSpecifics_PassphraseType.CUSTOM_PASSPHRASE ||
        !isEncryptedOnly(dataType, entity.specifics!, encrypted))
    ) {
      // ADR-0021: kept on the client and retried once a sync passphrase protects it.
      return reply(CommitResponse_ResponseType.TRANSIENT_ERROR, {
        errorMessage: 'sync_passphrase_required',
      });
    }

    const [existing] = await tx
      .select()
      .from(syncEntities)
      .where(
        entity.clientTagHash
          ? and(
              eq(syncEntities.accountId, store.accountId),
              eq(syncEntities.dataType, dataType),
              eq(syncEntities.clientTagHash, entity.clientTagHash),
            )
          : and(
              eq(syncEntities.accountId, store.accountId),
              eq(syncEntities.idString, entity.idString),
            ),
      );
    if (existing && existing.dataType !== dataType) {
      // An entity keeps its type: a Nigori entity rewritten as another type would drop the sync
      // passphrase without clearing the encrypted data (ADR-0021) and break the account's store.
      return reply(CommitResponse_ResponseType.INVALID_MESSAGE, {
        errorMessage: 'Entity data type cannot change',
      });
    }
    if (existing && existing.version !== entity.version) {
      return reply(CommitResponse_ResponseType.CONFLICT, {
        idString: existing.idString,
        version: existing.version,
      });
    }
    if (!existing && entity.deleted) {
      // Deleting something the server never had (created and removed offline) is a no-op.
      return reply(CommitResponse_ResponseType.SUCCESS, {
        idString: entity.idString,
        version: entity.version,
      });
    }
    if (dataType === DataType.NIGORI) {
      const incoming =
        entity.specifics?.specificsVariant.case === 'nigori'
          ? entity.specifics.specificsVariant.value
          : undefined;
      if (
        passphrase === NigoriSpecifics_PassphraseType.CUSTOM_PASSPHRASE &&
        incoming?.passphraseType !== NigoriSpecifics_PassphraseType.CUSTOM_PASSPHRASE
      ) {
        return reply(CommitResponse_ResponseType.INVALID_MESSAGE, {
          errorMessage: 'A sync passphrase cannot be removed without clearing server data',
        });
      }
    }

    const id = existing?.idString ?? serverId(dataType, entity.clientTagHash || randomUUID());
    const parent = entity.parentIdString
      ? (renamed.get(entity.parentIdString) ?? entity.parentIdString)
      : null;
    const version = await this.nextVersion(tx, store);
    const now = BigInt(this.clock.now().getTime());
    const values = {
      accountId: store.accountId,
      idString: id,
      dataType,
      clientTagHash: entity.clientTagHash || null,
      parentIdString: parent,
      serverDefinedUniqueTag: existing?.serverDefinedUniqueTag ?? null,
      version,
      ctime: existing?.ctime ?? (entity.ctime || now),
      mtime: entity.mtime || now,
      name: entity.name || entity.nonUniqueName,
      deleted: entity.deleted,
      folder: entity.folder,
      uniquePosition: entity.uniquePosition
        ? Buffer.from(toBinary(UniquePositionSchema, entity.uniquePosition))
        : null,
      specifics: Buffer.from(specificsBytes),
      originatorCacheGuid:
        existing?.originatorCacheGuid ?? (entity.originatorCacheGuid || cacheGuid || null),
      originatorClientItemId:
        existing?.originatorClientItemId ??
        (entity.originatorClientItemId || entity.idString || null),
    };
    await tx
      .insert(syncEntities)
      .values(values)
      .onConflictDoUpdate({ target: [syncEntities.accountId, syncEntities.idString], set: values });
    if (!existing) renamed.set(entity.idString, id);
    if (entity.deleted && entity.folder) await this.deleteDescendants(tx, store, id);
    return reply(CommitResponse_ResponseType.SUCCESS, { idString: id, version });
  }

  /** Deleting a bookmark folder deletes its subtree, as on Chromium's own servers. */
  private async deleteDescendants(tx: Tx, store: Store, folderId: string): Promise<void> {
    let parents = [folderId];
    while (parents.length > 0) {
      const children = await tx
        .select({ id: syncEntities.idString })
        .from(syncEntities)
        .where(
          and(
            eq(syncEntities.accountId, store.accountId),
            inArray(syncEntities.parentIdString, parents),
            eq(syncEntities.deleted, false),
          ),
        );
      for (const child of children) {
        await tx
          .update(syncEntities)
          .set({
            deleted: true,
            version: await this.nextVersion(tx, store),
            mtime: BigInt(this.clock.now().getTime()),
          })
          .where(
            and(eq(syncEntities.accountId, store.accountId), eq(syncEntities.idString, child.id)),
          );
      }
      parents = children.map((c) => c.id);
    }
  }

  /** Item counts per data type (tombstones excluded) for the account portal. */
  async status(accountId: string): Promise<{ dataType: number; items: number }[]> {
    const rows = await this.db
      .select({ dataType: syncEntities.dataType, items: sql<string>`count(*)` })
      .from(syncEntities)
      .where(
        and(
          eq(syncEntities.accountId, accountId),
          eq(syncEntities.deleted, false),
          eq(syncEntities.folder, false),
        ),
      )
      .groupBy(syncEntities.dataType)
      .orderBy(asc(syncEntities.dataType));
    return rows.map((row) => ({ dataType: row.dataType, items: Number(row.items) }));
  }

  /** Browsers that registered with Sync (newest activity first), for the account panel. */
  async syncDevices(accountId: string) {
    return this.db
      .select({
        id: devices.id,
        name: devices.name,
        platform: devices.platform,
        clientVersion: devices.clientVersion,
        lastSeenAt: devices.lastSeenAt,
      })
      .from(devices)
      .where(
        and(
          eq(devices.accountId, accountId),
          isNotNull(devices.syncCacheGuid),
          isNull(devices.revokedAt),
        ),
      )
      .orderBy(desc(devices.lastSeenAt));
  }

  /** Clears the account's sync data on request from the portal (same effect as CLEAR_SERVER_DATA). */
  async clearAccount(accountId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [store] = await tx
        .select()
        .from(syncStores)
        .where(eq(syncStores.accountId, accountId))
        .for('update');
      if (store) await this.clear(tx, accountId);
    });
  }

  /** Removes all data and starts a new epoch: clients see NOT_MY_BIRTHDAY and start over. */
  private async clear(tx: Tx, accountId: string): Promise<string> {
    await tx.delete(syncEntities).where(eq(syncEntities.accountId, accountId));
    const birthday = this.newBirthday();
    await tx
      .update(syncStores)
      .set({
        birthday,
        keystoreKey: this.keyring.encrypt(
          randomBytes(KEYSTORE_KEY_BYTES),
          `sync_stores:${accountId}`,
        ),
      })
      .where(eq(syncStores.accountId, accountId));
    return birthday;
  }
}

function nigoriOf(bytes: Buffer | undefined): NigoriSpecifics | undefined {
  if (!bytes) return undefined;
  const specifics = fromBinary(EntitySpecificsSchema, bytes);
  return specifics.specificsVariant.case === 'nigori'
    ? specifics.specificsVariant.value
    : undefined;
}

/**
 * Whether a sensitive entity carries nothing readable. Passwords use their own `encrypted` field
 * and must not include client-only data or the plaintext metadata Chromium sends only under
 * keystore encryption; other types must be wrapped in EntitySpecifics.encrypted.
 */
export function isEncryptedOnly(
  dataType: number,
  specifics: EntitySpecifics,
  wrapped: boolean,
): boolean {
  if (dataType !== DataType.PASSWORDS) return wrapped;
  if (specifics.specificsVariant.case !== 'password') return false;
  const password = specifics.specificsVariant.value;
  return (
    password.encrypted !== undefined &&
    password.clientOnlyEncryptedData === undefined &&
    password.unencryptedMetadata === undefined
  );
}

function toProto(row: Row): SyncEntity {
  return create(SyncEntitySchema, {
    idString: row.idString,
    ...(row.parentIdString ? { parentIdString: row.parentIdString } : {}),
    version: row.version,
    mtime: row.mtime,
    ctime: row.ctime,
    name: row.name,
    nonUniqueName: row.name,
    ...(row.serverDefinedUniqueTag ? { serverDefinedUniqueTag: row.serverDefinedUniqueTag } : {}),
    deleted: row.deleted,
    folder: row.folder,
    ...(row.clientTagHash ? { clientTagHash: row.clientTagHash } : {}),
    ...(row.originatorCacheGuid ? { originatorCacheGuid: row.originatorCacheGuid } : {}),
    ...(row.originatorClientItemId ? { originatorClientItemId: row.originatorClientItemId } : {}),
    ...(row.uniquePosition
      ? { uniquePosition: fromBinary(UniquePositionSchema, row.uniquePosition) }
      : {}),
    specifics: fromBinary(EntitySpecificsSchema, row.specifics),
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
