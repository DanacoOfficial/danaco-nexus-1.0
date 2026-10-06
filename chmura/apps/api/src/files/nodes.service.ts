import { Inject, Injectable } from '@nestjs/common';
import { ConflictError, DomainError, NotFoundError } from '@nexus/service-kit';
import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { DATABASE, type Database, type Transaction } from '../database/db.js';
import { fileVersions, nodes } from '../database/schema.js';
import { ObjectStore } from '../storage/object-store.js';
import { UsageService } from '../usage/usage.service.js';

export type NodeRow = typeof nodes.$inferSelect;

/** File and folder names: no path separators or control characters, not "." or "..". */
export const nodeNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .refine(
    (name) =>
      ![...name].some(
        (char) =>
          char === '/' || char === '\\' || char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127,
      ) &&
      name !== '.' &&
      name !== '..',
    'Invalid name',
  );

export function nodeView(row: NodeRow, scanStatus?: string | null) {
  return {
    id: row.id,
    parentId: row.parentId,
    kind: row.kind,
    name: row.name,
    size: row.size,
    mimeType: row.mimeType,
    scanStatus: row.kind === 'file' ? (scanStatus ?? null) : null,
    trashedAt: row.trashedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** PostgreSQL unique violation, raw or wrapped by Drizzle (DrizzleQueryError.cause). */
export const isUniqueViolation = (error: unknown): boolean => {
  const candidate = error as { code?: string; cause?: unknown } | null;
  if (typeof candidate !== 'object' || candidate === null) return false;
  return candidate.code === '23505' || isUniqueViolation(candidate.cause);
};

/** The folder tree of an account, the trash and file versions. */
@Injectable()
export class NodesService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly store: ObjectStore,
    private readonly usage: UsageService,
  ) {}

  async root(accountId: string, tx: Transaction | Database = this.db): Promise<NodeRow> {
    const [existing] = await tx
      .select()
      .from(nodes)
      .where(and(eq(nodes.accountId, accountId), isNull(nodes.parentId)));
    if (existing) return existing;
    await tx
      .insert(nodes)
      .values({ id: randomUUID(), accountId, parentId: null, kind: 'folder', name: '' })
      .onConflictDoNothing();
    const [created] = await tx
      .select()
      .from(nodes)
      .where(and(eq(nodes.accountId, accountId), isNull(nodes.parentId)));
    return created!;
  }

  /** A node of the account; trashed nodes only when asked for (trash views). */
  async get(
    accountId: string,
    id: string,
    options: { trashed?: boolean; tx?: Transaction | Database } = {},
  ): Promise<NodeRow> {
    const [row] = await (options.tx ?? this.db)
      .select()
      .from(nodes)
      .where(and(eq(nodes.id, id), eq(nodes.accountId, accountId)));
    if (!row || (row.trashedAt !== null) !== (options.trashed ?? false))
      throw new NotFoundError(row?.kind === 'folder' ? 'Folder' : 'Item');
    return row;
  }

  async folder(
    accountId: string,
    id: string,
    tx: Transaction | Database = this.db,
  ): Promise<NodeRow> {
    const row = await this.get(accountId, id, { tx });
    if (row.kind !== 'folder') throw new DomainError('not_a_folder', 422, 'Not a folder');
    return row;
  }

  async withScanStatus(rows: NodeRow[]) {
    const versionIds = rows
      .map((r) => r.currentVersionId)
      .filter((id): id is string => id !== null);
    const statuses = versionIds.length
      ? await this.db
          .select({ id: fileVersions.id, status: fileVersions.scanStatus })
          .from(fileVersions)
          .where(inArray(fileVersions.id, versionIds))
      : [];
    const byId = new Map(statuses.map((s) => [s.id, s.status]));
    return rows.map((row) =>
      nodeView(row, row.currentVersionId ? byId.get(row.currentVersionId) : null),
    );
  }

  async children(accountId: string, parentId: string) {
    await this.folder(accountId, parentId);
    const rows = await this.db
      .select()
      .from(nodes)
      .where(
        and(eq(nodes.accountId, accountId), eq(nodes.parentId, parentId), isNull(nodes.trashedAt)),
      )
      .orderBy(desc(sql`${nodes.kind} = 'folder'`), asc(sql`lower(${nodes.name})`));
    return this.withScanStatus(rows);
  }

  /** Folders from the root down to (and including) the node, for breadcrumbs. */
  async path(accountId: string, id: string) {
    const rows = await this.db.execute<{
      id: string;
      name: string;
      parent_id: string | null;
      depth: number;
    }>(sql`
      with recursive chain as (
        select id, name, parent_id, 0 as depth from cloud.nodes where id = ${id} and account_id = ${accountId}
        union all
        select n.id, n.name, n.parent_id, c.depth + 1 from cloud.nodes n join chain c on n.id = c.parent_id
      )
      select id, name, parent_id, depth from chain order by depth desc`);
    return [...rows].map((row) => ({ id: row.id, name: row.name }));
  }

  async createFolder(accountId: string, parentId: string, name: string) {
    return this.db.transaction(async (tx) => {
      await this.folder(accountId, parentId, tx);
      const id = randomUUID();
      try {
        await tx.insert(nodes).values({ id, accountId, parentId, kind: 'folder', name });
      } catch (error) {
        if (isUniqueViolation(error))
          throw new ConflictError('name_taken', `"${name}" already exists in this folder`);
        throw error;
      }
      return nodeView(await this.get(accountId, id, { tx }));
    });
  }

  async update(
    accountId: string,
    id: string,
    change: { name?: string | undefined; parentId?: string | undefined },
  ) {
    return this.db.transaction(async (tx) => {
      const node = await this.get(accountId, id, { tx });
      if (node.parentId === null)
        throw new DomainError('root_immutable', 422, 'The root folder cannot be changed');
      if (change.parentId && change.parentId !== node.parentId) {
        await this.folder(accountId, change.parentId, tx);
        const ancestors = await this.path(accountId, change.parentId);
        if (ancestors.some((a) => a.id === id))
          throw new DomainError('invalid_move', 422, 'A folder cannot be moved into itself');
      }
      try {
        await tx
          .update(nodes)
          .set({
            name: change.name ?? node.name,
            parentId: change.parentId ?? node.parentId,
            updatedAt: new Date(),
          })
          .where(eq(nodes.id, id));
      } catch (error) {
        if (isUniqueViolation(error))
          throw new ConflictError('name_taken', 'An item with this name already exists there');
        throw error;
      }
      const [updated] = await this.withScanStatus([await this.get(accountId, id, { tx })]);
      return updated!;
    });
  }

  private async subtree(
    tx: Transaction | Database,
    accountId: string,
    id: string,
  ): Promise<string[]> {
    const rows = await tx.execute<{ id: string }>(sql`
      with recursive tree as (
        select id from cloud.nodes where id = ${id} and account_id = ${accountId}
        union all
        select n.id from cloud.nodes n join tree t on n.parent_id = t.id where n.account_id = ${accountId}
      )
      select id from tree`);
    return [...rows].map((row) => row.id);
  }

  /** Moves a node and everything below it to the trash; they share its trash root. */
  async trash(accountId: string, id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const node = await this.get(accountId, id, { tx });
      if (node.parentId === null)
        throw new DomainError('root_immutable', 422, 'The root folder cannot be deleted');
      const ids = await this.subtree(tx, accountId, id);
      await tx
        .update(nodes)
        .set({ trashedAt: new Date(), trashRootId: id })
        .where(and(inArray(nodes.id, ids), isNull(nodes.trashedAt)));
    });
  }

  async trashList(accountId: string) {
    const rows = await this.db
      .select()
      .from(nodes)
      .where(
        and(
          eq(nodes.accountId, accountId),
          isNotNull(nodes.trashedAt),
          sql`${nodes.trashRootId} = ${nodes.id}`,
        ),
      )
      .orderBy(desc(nodes.trashedAt));
    return this.withScanStatus(rows);
  }

  /** Restores a trashed subtree; to the root if its folder is gone, renamed if the name is taken. */
  async restore(accountId: string, id: string) {
    return this.db.transaction(async (tx) => {
      const node = await this.get(accountId, id, { trashed: true, tx });
      if (node.trashRootId !== node.id)
        throw new DomainError(
          'not_trash_root',
          422,
          'Restore the folder this item was deleted with',
        );
      const [parent] = await tx
        .select()
        .from(nodes)
        .where(and(eq(nodes.id, node.parentId!), isNull(nodes.trashedAt)));
      const parentId = parent ? parent.id : (await this.root(accountId, tx)).id;
      let name = node.name;
      for (let attempt = 1; ; attempt += 1) {
        const [taken] = await tx
          .select({ id: nodes.id })
          .from(nodes)
          .where(
            and(
              eq(nodes.accountId, accountId),
              eq(nodes.parentId, parentId),
              isNull(nodes.trashedAt),
              sql`lower(${nodes.name}) = lower(${name})`,
            ),
          );
        if (!taken) break;
        const dot = node.kind === 'file' ? node.name.lastIndexOf('.') : -1;
        name =
          dot > 0
            ? `${node.name.slice(0, dot)} (${attempt})${node.name.slice(dot)}`
            : `${node.name} (${attempt})`;
      }
      await tx.update(nodes).set({ parentId, name }).where(eq(nodes.id, id));
      await tx
        .update(nodes)
        .set({ trashedAt: null, trashRootId: null })
        .where(and(eq(nodes.accountId, accountId), eq(nodes.trashRootId, id)));
      const [restored] = await this.withScanStatus([await this.get(accountId, id, { tx })]);
      return restored!;
    });
  }

  /** Deletes a trashed subtree for good: objects, versions, storage usage. */
  async purge(accountId: string, id: string): Promise<void> {
    const keys = await this.db.transaction(async (tx) => {
      const node = await this.get(accountId, id, { trashed: true, tx });
      return this.destroy(tx, accountId, await this.subtree(tx, accountId, node.id));
    });
    await this.store.remove(keys);
  }

  async emptyTrash(accountId: string, olderThan?: Date): Promise<number> {
    const roots = await this.db
      .select({ id: nodes.id })
      .from(nodes)
      .where(
        and(
          eq(nodes.accountId, accountId),
          isNotNull(nodes.trashedAt),
          sql`${nodes.trashRootId} = ${nodes.id}`,
          ...(olderThan ? [lt(nodes.trashedAt, olderThan)] : []),
        ),
      );
    for (const root of roots) await this.purge(accountId, root.id);
    return roots.length;
  }

  /** Removes rows of the given nodes and returns the object keys to delete after commit. */
  async destroy(tx: Transaction, accountId: string, ids: string[]): Promise<string[]> {
    const versions = await tx
      .select({ key: fileVersions.objectKey, size: fileVersions.size })
      .from(fileVersions)
      .where(inArray(fileVersions.nodeId, ids));
    await tx.delete(nodes).where(and(eq(nodes.accountId, accountId), inArray(nodes.id, ids)));
    await this.usage.free(
      tx,
      accountId,
      versions.reduce((sum, v) => sum + v.size, 0),
    );
    return versions.map((v) => v.key);
  }

  async versions(accountId: string, fileId: string) {
    const file = await this.get(accountId, fileId);
    if (file.kind !== 'file') throw new DomainError('not_a_file', 422, 'Not a file');
    const rows = await this.db
      .select()
      .from(fileVersions)
      .where(eq(fileVersions.nodeId, fileId))
      .orderBy(desc(fileVersions.versionNo));
    return rows.map((v) => ({
      id: v.id,
      versionNo: v.versionNo,
      size: v.size,
      sha256: v.sha256?.toString('hex') ?? null,
      scanStatus: v.scanStatus,
      current: v.id === file.currentVersionId,
      createdAt: v.createdAt.toISOString(),
    }));
  }

  async restoreVersion(accountId: string, fileId: string, versionId: string) {
    return this.db.transaction(async (tx) => {
      await this.get(accountId, fileId, { tx });
      const [version] = await tx
        .select()
        .from(fileVersions)
        .where(and(eq(fileVersions.id, versionId), eq(fileVersions.nodeId, fileId)));
      if (!version) throw new NotFoundError('Version');
      await tx
        .update(nodes)
        .set({ currentVersionId: version.id, size: version.size, updatedAt: new Date() })
        .where(eq(nodes.id, fileId));
      const [restored] = await this.withScanStatus([await this.get(accountId, fileId, { tx })]);
      return restored!;
    });
  }
}
