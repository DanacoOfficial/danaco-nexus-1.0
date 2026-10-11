import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import { Inject, Injectable } from '@nestjs/common';
import type { Keyring } from '@nexus/service-kit';
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { randomBytes, randomUUID } from 'node:crypto';
import { Clock } from '../common/clock.js';
import { DATABASE, type Database } from '../database/db.js';
import { devices, familyFilters, syncEntities, syncStores } from '../database/schema.js';
import { familyPreferences, preferenceTagHash, FAMILY_PREF_NAMES } from './family-prefs.js';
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

const MANAGED_TAG_HASHES: ReadonlySet<string> = new Set(FAMILY_PREF_NAMES.map(preferenceTagHash));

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
    if (!nigori) {
      // A new store (first contact or after a reset) gets the account's managed prefs back.
      await this.createTopLevel(tx, store!, DataType.NIGORI);
      await this.writeFamilyPreferences(tx, store!);
    }
    return store!;
  }

  /**
   * Writes a child account's content filter into its store as PREFERENCES entities (ADR-0033);
   * the family_filters row stays the source of truth. Unchanged prefs keep their version.
   */
  private async writeFamilyPreferences(tx: Tx, store: Store): Promise<void> {
    const [filter] = await tx
      .select()
      .from(familyFilters)
      .where(eq(familyFilters.childAccountId, store.accountId));
    if (!filter) return;
    const now = BigInt(this.clock.now().getTime());
    for (const pref of familyPreferences(filter)) {
      const tagHash = preferenceTagHash(pref.name);
      const specifics = Buffer.from(
        toBinary(
          EntitySpecificsSchema,
          create(EntitySpecificsSchema, {
            specificsVariant: { case: 'preference', value: { name: pref.name, value: pref.value } },
          }),
        ),
      );
      const [existing] = await tx
        .select()
        .from(syncEntities)
        .where(
          and(
            eq(syncEntities.accountId, store.accountId),
            eq(syncEntities.dataType, DataType.PREFERENCES),
            eq(syncEntities.clientTagHash, tagHash),
          ),
        );
      if (existing && !existing.deleted && existing.specifics.equals(specifics)) continue;
      const values = {
        accountId: store.accountId,
        idString: existing?.idString ?? serverId(DataType.PREFERENCES, tagHash),
        dataType: DataType.PREFERENCES,
        clientTagHash: tagHash,
        parentIdString: null,
        version: await this.nextVersion(tx, store),
        ctime: existing?.ctime ?? now,
        mtime: now,
        name: pref.name,
        deleted: false,
        folder: false,
        specifics,
      };
      await tx
        .insert(syncEntities)
        .values(values)
        .onConflictDoUpdate({
          target: [syncEntities.accountId, syncEntities.idString],
          set: values,
        });
    }
  }

  /** Applies a changed family filter to the child's store (called by FamilyService). */
  async applyFamilyFilter(childAccountId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const store = await this.lockStore(tx, childAccountId);
      await this.writeFamilyPreferences(tx, store);
    });
  }

  /** Whether the account's store is protected by a custom passphrase (server cannot write prefs). */
  async hasCustomPassphrase(accountId: string): Promise<boolean> {
    return (
      (await this.passphraseType(this.db as unknown as Tx, accountId)) ===
      NigoriSpecifics_PassphraseType.CUSTOM_PASSPHRASE
    );
  }

  /** Managed prefs of a child cannot be changed from its browsers. */
  private async isManagedPreference(tx: Tx, accountId: string, tagHash: string) {
    if (!MANAGED_TAG_HASHES.has(tagHash)) return false;
    const [filter] = await tx
      .select({ id: familyFilters.childAccountId })
      .from(familyFilters)
      .where(eq(familyFilters.childAccountId, accountId));
    return filter !== undefined;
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
    if (
      existing &&
      dataType === DataType.PREFERENCES &&
      (await this.isManagedPreference(tx, store.accountId, entity.clientTagHash))
    ) {
      // The client takes the server's value on conflict (ADR-0033). The entity gets a new version
      // so the client's next GetUpdates returns it even if it had already seen the old one.
      const version = await this.nextVersion(tx, store);
      await tx
        .update(syncEntities)
        .set({ version, mtime: BigInt(this.clock.now().getTime()) })
        .where(
          and(
            eq(syncEntities.accountId, store.accountId),
            eq(syncEntities.idString, existing.idString),
          ),
        );
      return reply(CommitResponse_ResponseType.CONFLICT, {
        idString: existing.idString,
        version,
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

  /**
   * Deletes the account's Sync store (its entities cascade) and the devices registered by Sync.
   * The account itself stays. Returns whether anything was deleted.
   */
  async deleteAccountData(accountId: string): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const stores = await tx
        .delete(syncStores)
        .where(eq(syncStores.accountId, accountId))
        .returning({ accountId: syncStores.accountId });
      const syncDevices = await tx
        .delete(devices)
        .where(and(eq(devices.accountId, accountId), isNotNull(devices.syncCacheGuid)))
        .returning({ id: devices.id });
      return stores.length > 0 || syncDevices.length > 0;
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
