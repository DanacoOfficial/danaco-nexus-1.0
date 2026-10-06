import { Inject, Injectable } from '@nestjs/common';
import {
  ConflictError,
  DomainError,
  NotFoundError,
  planLimits,
  type Principal,
} from '@nexus/service-kit';
import { and, asc, desc, eq, isNull, lt, sql } from 'drizzle-orm';
import { randomBytes, randomUUID } from 'node:crypto';
import type { Logger } from 'pino';
import { AccountKeysService } from '../crypto/account-keys.service.js';
import {
  NONCE_PREFIX_SIZE,
  SEGMENT_SIZE,
  sealSegments,
  type ObjectCipherContext,
} from '../crypto/segment-cipher.js';
import { DATABASE, type Database, type Transaction } from '../database/db.js';
import { backups, fileVersions, nodes, uploads } from '../database/schema.js';
import { nodeNameSchema, NodesService } from '../files/nodes.service.js';
import { ScanService } from '../scan/scan.service.js';
import { ObjectStore } from '../storage/object-store.js';
import { UsageService } from '../usage/usage.service.js';

export const UPLOADS_LOGGER = Symbol('UPLOADS_LOGGER');
/** S3 accepts at most 10 000 parts and requires 5 MiB for every part but the last. */
export const MIN_PART_BYTES = 5 * 1024 * 1024;
export const UPLOAD_TTL_MS = 24 * 60 * 60 * 1000;
/** Profile backups kept per device and profile; older ones are deleted automatically. */
export const BACKUPS_KEPT = 5;

type UploadRow = typeof uploads.$inferSelect;

export interface UploadRequest {
  length: number;
  metadata: Record<string, string>;
}

/**
 * tus 1.0 resumable uploads (Core, Creation, Termination, Expiration). Received bytes are sealed
 * in 64 KiB segments with the account key and sent to S3 as multipart parts of at least 5 MiB;
 * the unsealed remainder between requests stays in the database, encrypted.
 */
@Injectable()
export class UploadsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(UPLOADS_LOGGER) private readonly logger: Logger,
    private readonly store: ObjectStore,
    private readonly keys: AccountKeysService,
    private readonly usage: UsageService,
    private readonly nodes: NodesService,
    private readonly scans: ScanService,
  ) {}

  async create(principal: Principal, request: UploadRequest) {
    const { accountId } = principal;
    const kind = request.metadata.kind === 'backup' ? 'backup' : 'file';
    const name = nodeNameSchema.safeParse(
      request.metadata.filename ?? (kind === 'backup' ? 'profile-backup' : ''),
    );
    if (!name.success)
      throw new DomainError(
        'invalid_metadata',
        422,
        'Invalid upload metadata',
        'Upload-Metadata needs a valid "filename"',
      );
    let parentId: string | null = null;
    let nodeId: string | null = null;
    if (kind === 'file') {
      if (request.metadata.nodeId) {
        const file = await this.nodes.get(accountId, request.metadata.nodeId);
        if (file.kind !== 'file') throw new DomainError('not_a_file', 422, 'Not a file');
        nodeId = file.id;
        parentId = file.parentId;
      } else {
        parentId = request.metadata.parentId
          ? (await this.nodes.folder(accountId, request.metadata.parentId)).id
          : (await this.nodes.root(accountId)).id;
      }
    } else if (!request.metadata.deviceName || !request.metadata.profileName) {
      throw new DomainError(
        'invalid_metadata',
        422,
        'Invalid upload metadata',
        'Backups need "deviceName" and "profileName"',
      );
    }
    const id = randomUUID();
    const objectKey = `accounts/${accountId}/objects/${randomUUID()}`;
    const noncePrefix = randomBytes(NONCE_PREFIX_SIZE);
    const created = await this.db.transaction(async (tx) => {
      await this.usage.reserve(tx, accountId, principal.plan, request.length);
      const s3UploadId = await this.store.startMultipart(objectKey);
      const expiresAt = new Date(Date.now() + UPLOAD_TTL_MS);
      await tx.insert(uploads).values({
        id,
        accountId,
        kind,
        parentId,
        nodeId,
        name: name.data,
        mimeType: request.metadata.filetype || null,
        metadata:
          kind === 'backup'
            ? {
                deviceName: request.metadata.deviceName!,
                profileName: request.metadata.profileName!,
              }
            : {},
        length: request.length,
        objectKey,
        noncePrefix,
        s3UploadId,
        expiresAt,
      });
      return { id, expiresAt };
    });
    // tus clients send no PATCH for an empty file: the creation itself completes it.
    if (request.length === 0) await this.append(principal, id, 0, Buffer.alloc(0));
    return created;
  }

  private async locked(tx: Transaction, accountId: string, id: string): Promise<UploadRow> {
    const [row] = await tx
      .select()
      .from(uploads)
      .where(and(eq(uploads.id, id), eq(uploads.accountId, accountId)))
      .for('update');
    if (!row || row.expiresAt < new Date()) throw new NotFoundError('Upload');
    return row;
  }

  async status(accountId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(uploads)
      .where(and(eq(uploads.id, id), eq(uploads.accountId, accountId)));
    if (!row || row.expiresAt < new Date()) throw new NotFoundError('Upload');
    return { offset: row.offset, length: row.length, expiresAt: row.expiresAt };
  }

  /** Appends a PATCH body at `offset`; completes the upload once all bytes arrived. */
  async append(principal: Principal, id: string, offset: number, body: Buffer) {
    const result = await this.db.transaction(async (tx) => {
      const upload = await this.locked(tx, principal.accountId, id);
      if (offset !== upload.offset)
        throw new ConflictError('offset_mismatch', `Upload is at offset ${upload.offset}`);
      if (upload.offset + body.length > upload.length)
        throw new DomainError('length_exceeded', 413, 'More bytes than declared in Upload-Length');
      const key = await this.keys.dataKey(principal.accountId);
      const context = this.cipherContext(key, upload);
      const tail = upload.tail
        ? this.keys.openValue(key, upload.tail, `upload:${upload.id}`)
        : Buffer.alloc(0);
      let pending = Buffer.concat([tail, body]);
      const newOffset = upload.offset + body.length;
      const final = newOffset === upload.length;
      const parts = [...upload.parts];
      let sealedBytes = upload.sealedBytes;
      const cut = final ? pending.length : Math.floor(pending.length / SEGMENT_SIZE) * SEGMENT_SIZE;
      if (final || cut >= MIN_PART_BYTES) {
        const sealed = sealSegments(context, sealedBytes / SEGMENT_SIZE, pending.subarray(0, cut));
        const partNumber = parts.length + 1;
        parts.push({
          partNumber,
          etag: await this.store.uploadPart(
            upload.objectKey,
            upload.s3UploadId,
            partNumber,
            sealed,
          ),
        });
        sealedBytes += cut;
        pending = pending.subarray(cut);
      }
      await tx
        .update(uploads)
        .set({
          offset: newOffset,
          sealedBytes,
          parts,
          tail:
            pending.length > 0 ? this.keys.sealValue(key, pending, `upload:${upload.id}`) : null,
        })
        .where(eq(uploads.id, upload.id));
      if (!final) return { offset: newOffset, completed: undefined };
      await this.store.completeMultipart(upload.objectKey, upload.s3UploadId, parts);
      return {
        offset: newOffset,
        completed: await this.finish(tx, principal, { ...upload, parts }),
      };
    });
    if (result.completed?.scanVersionId) this.scans.enqueue(result.completed.scanVersionId);
    if (result.completed?.removedKeys.length) await this.store.remove(result.completed.removedKeys);
    return result;
  }

  private cipherContext(
    key: Buffer,
    upload: Pick<UploadRow, 'noncePrefix' | 'objectKey' | 'length'>,
  ): ObjectCipherContext {
    return {
      key,
      noncePrefix: upload.noncePrefix,
      objectKey: upload.objectKey,
      size: upload.length,
    };
  }

  /** Turns a completed upload into a file version or a backup and settles the reservation. */
  private async finish(tx: Transaction, principal: Principal, upload: UploadRow) {
    const { accountId } = principal;
    await this.usage.commit(tx, accountId, upload.length);
    await tx.delete(uploads).where(eq(uploads.id, upload.id));
    if (upload.kind === 'backup') {
      const backupId = randomUUID();
      await tx.insert(backups).values({
        id: backupId,
        accountId,
        deviceName: upload.metadata.deviceName!,
        profileName: upload.metadata.profileName!,
        objectKey: upload.objectKey,
        noncePrefix: upload.noncePrefix,
        size: upload.length,
      });
      const old = await tx
        .select()
        .from(backups)
        .where(
          and(
            eq(backups.accountId, accountId),
            eq(backups.deviceName, upload.metadata.deviceName!),
            eq(backups.profileName, upload.metadata.profileName!),
          ),
        )
        .orderBy(desc(backups.createdAt), desc(backups.id))
        .offset(BACKUPS_KEPT);
      for (const backup of old) await tx.delete(backups).where(eq(backups.id, backup.id));
      await this.usage.free(
        tx,
        accountId,
        old.reduce((sum, b) => sum + b.size, 0),
      );
      return {
        backupId,
        removedKeys: old.map((b) => b.objectKey),
        scanVersionId: undefined,
        nodeId: undefined,
      };
    }

    // A new version of the target file, or of a file with the same name in the folder.
    let fileId = upload.nodeId;
    let name = upload.name;
    if (!fileId) {
      const [sameName] = await tx
        .select()
        .from(nodes)
        .where(
          and(
            eq(nodes.accountId, accountId),
            eq(nodes.parentId, upload.parentId!),
            isNull(nodes.trashedAt),
            sql`lower(${nodes.name}) = lower(${upload.name})`,
          ),
        );
      if (sameName?.kind === 'file') fileId = sameName.id;
      else if (sameName) name = `${upload.name} (1)`;
    }
    const [lastVersion] = fileId
      ? await tx
          .select({ versionNo: fileVersions.versionNo })
          .from(fileVersions)
          .where(eq(fileVersions.nodeId, fileId))
          .orderBy(desc(fileVersions.versionNo))
          .limit(1)
      : [];
    if (!fileId) {
      fileId = randomUUID();
      await tx.insert(nodes).values({
        id: fileId,
        accountId,
        parentId: upload.parentId,
        kind: 'file',
        name,
        mimeType: upload.mimeType,
      });
    }
    const versionId = randomUUID();
    await tx.insert(fileVersions).values({
      id: versionId,
      nodeId: fileId,
      accountId,
      versionNo: (lastVersion?.versionNo ?? 0) + 1,
      objectKey: upload.objectKey,
      noncePrefix: upload.noncePrefix,
      size: upload.length,
    });
    await tx
      .update(nodes)
      .set({
        currentVersionId: versionId,
        size: upload.length,
        mimeType: upload.mimeType,
        updatedAt: new Date(),
      })
      .where(eq(nodes.id, fileId));

    // Keep the plan's number of versions: the oldest non-current ones go.
    const keep = planLimits(principal.plan).fileVersions;
    const surplus = await tx
      .select()
      .from(fileVersions)
      .where(eq(fileVersions.nodeId, fileId))
      .orderBy(desc(fileVersions.versionNo))
      .offset(keep);
    for (const version of surplus)
      await tx.delete(fileVersions).where(eq(fileVersions.id, version.id));
    await this.usage.free(
      tx,
      accountId,
      surplus.reduce((sum, v) => sum + v.size, 0),
    );
    return {
      nodeId: fileId,
      scanVersionId: versionId,
      removedKeys: surplus.map((v) => v.objectKey),
      backupId: undefined,
    };
  }

  /**
   * Replaces a file's content in one request (an "edit" share link): a new version, billed and
   * limited by the owner's plan recorded on the link.
   */
  async replace(owner: { accountId: string; plan: string }, fileId: string, body: Buffer) {
    const principal: Principal = { ...owner, sessionId: 'share-link', scopes: [], amr: [] };
    const file = await this.nodes.get(owner.accountId, fileId);
    const { id } = await this.create(principal, {
      length: body.length,
      metadata: { filename: file.name, nodeId: file.id, filetype: file.mimeType ?? '' },
    });
    if (body.length > 0) await this.append(principal, id, 0, body);
  }

  async abort(accountId: string, id: string): Promise<void> {
    const upload = await this.db.transaction(async (tx) => {
      const row = await this.locked(tx, accountId, id);
      await tx.delete(uploads).where(eq(uploads.id, row.id));
      await this.usage.release(tx, accountId, row.length);
      return row;
    });
    await this.store.abortMultipart(upload.objectKey, upload.s3UploadId);
  }

  /** Aborts uploads past their expiry (tus Expiration); run by the maintenance job. */
  async expire(now = new Date()): Promise<number> {
    const expired = await this.db
      .select()
      .from(uploads)
      .where(lt(uploads.expiresAt, now))
      .orderBy(asc(uploads.expiresAt))
      .limit(500);
    for (const upload of expired) {
      await this.db.transaction(async (tx) => {
        await tx.delete(uploads).where(eq(uploads.id, upload.id));
        await this.usage.release(tx, upload.accountId, upload.length);
      });
      await this.store
        .abortMultipart(upload.objectKey, upload.s3UploadId)
        .catch((error: unknown) => {
          this.logger.warn(
            { err: error, uploadId: upload.id },
            'abort of an expired multipart upload failed',
          );
        });
    }
    return expired.length;
  }
}
