import { Inject, Injectable } from '@nestjs/common';
import {
  DomainError,
  NotFoundError,
  randomToken,
  sha256,
  UnauthorizedError,
} from '@nexus/service-kit';
import { hash, verify } from '@node-rs/argon2';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { CLOUD_CONFIG, type CloudConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import { fileVersions, nodes, shares } from '../database/schema.js';
import { type NodeRow, NodesService } from '../files/nodes.service.js';

export const SHARE_UNLOCK_TTL_MS = 60 * 60 * 1000;
type ShareRow = typeof shares.$inferSelect;

export interface ShareInput {
  permission: 'view' | 'download' | 'edit';
  password?: string | undefined;
  expiresAt?: string | undefined;
}

/**
 * Links to a file or folder. The token is shown once and only its SHA-256 is stored. A password
 * protected link is opened with an unlock grant: an HMAC over (share id, expiry) keyed with a
 * per-deployment secret derived from the KEK, so no session state is needed.
 */
@Injectable()
export class SharesService {
  private readonly grantKey: Buffer;

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CLOUD_CONFIG) private readonly config: CloudConfig,
    private readonly nodes: NodesService,
  ) {
    this.grantKey = createHmac('sha256', config.NEXUS_KEK).update('cloud-share-unlock').digest();
  }

  private view(row: ShareRow, token?: string) {
    return {
      id: row.id,
      nodeId: row.nodeId,
      permission: row.permission,
      passwordProtected: row.passwordHash !== null,
      expiresAt: row.expiresAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      ...(token ? { url: `${this.config.PORTAL_ORIGIN}/cloud/s/${token}`, token } : {}),
    };
  }

  async create(accountId: string, plan: string, nodeId: string, input: ShareInput) {
    const node = await this.nodes.get(accountId, nodeId);
    if (input.permission === 'edit' && node.kind !== 'file')
      throw new DomainError('not_a_file', 422, 'Only a file can be shared for editing');
    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
    if (expiresAt && expiresAt <= new Date())
      throw new DomainError('invalid_expiry', 422, 'The expiry date is in the past');
    const token = randomToken(24);
    const [row] = await this.db
      .insert(shares)
      .values({
        id: randomUUID(),
        nodeId,
        accountId,
        tokenHash: sha256(token),
        permission: input.permission,
        ownerPlan: plan,
        passwordHash: input.password ? await hash(input.password) : null,
        expiresAt,
      })
      .returning();
    return this.view(row!, token);
  }

  async list(accountId: string, nodeId: string) {
    await this.nodes.get(accountId, nodeId);
    const rows = await this.db
      .select()
      .from(shares)
      .where(
        and(eq(shares.accountId, accountId), eq(shares.nodeId, nodeId), isNull(shares.revokedAt)),
      )
      .orderBy(desc(shares.createdAt));
    return rows.map((row) => this.view(row));
  }

  async revoke(accountId: string, id: string): Promise<void> {
    const updated = await this.db
      .update(shares)
      .set({ revokedAt: new Date() })
      .where(and(eq(shares.id, id), eq(shares.accountId, accountId), isNull(shares.revokedAt)))
      .returning({ id: shares.id });
    if (updated.length === 0) throw new NotFoundError('Share');
  }

  /** The active share behind a token and its (not trashed) node. */
  async resolve(token: string): Promise<{ share: ShareRow; node: NodeRow }> {
    const [row] = await this.db
      .select({ share: shares, node: nodes })
      .from(shares)
      .innerJoin(nodes, eq(nodes.id, shares.nodeId))
      .where(
        and(eq(shares.tokenHash, sha256(token)), isNull(shares.revokedAt), isNull(nodes.trashedAt)),
      );
    if (!row || (row.share.expiresAt && row.share.expiresAt <= new Date()))
      throw new NotFoundError('Share');
    return row;
  }

  private sign(shareId: string, expires: number): string {
    return createHmac('sha256', this.grantKey).update(`${shareId}.${expires}`).digest('base64url');
  }

  async unlock(token: string, password: string): Promise<{ grant: string; expiresAt: string }> {
    const { share } = await this.resolve(token);
    if (!share.passwordHash || !(await verify(share.passwordHash, password))) {
      throw new UnauthorizedError('share_password_invalid', 'The password is not correct');
    }
    const expires = Date.now() + SHARE_UNLOCK_TTL_MS;
    return {
      grant: `${expires}.${this.sign(share.id, expires)}`,
      expiresAt: new Date(expires).toISOString(),
    };
  }

  /** Resolves a share and checks the unlock grant of password-protected links. */
  async access(token: string, grant: string | undefined) {
    const resolved = await this.resolve(token);
    if (resolved.share.passwordHash) {
      const [expires, signature] = (grant ?? '').split('.');
      const expected = Buffer.from(this.sign(resolved.share.id, Number(expires)));
      const given = Buffer.from(signature ?? '');
      if (
        !expires ||
        Number(expires) < Date.now() ||
        given.length !== expected.length ||
        !timingSafeEqual(given, expected)
      ) {
        throw new UnauthorizedError('share_locked', 'Enter the password to open this link');
      }
    }
    return resolved;
  }

  /** A file reachable through the share: the shared file itself or one below the shared folder. */
  async sharedFile(root: NodeRow, fileId: string) {
    const [file] = await this.db.execute<{ id: string }>(sql`
      with recursive tree as (
        select id from cloud.nodes where id = ${root.id} and trashed_at is null
        union all
        select n.id from cloud.nodes n join tree t on n.parent_id = t.id where n.trashed_at is null
      )
      select id from tree where id = ${fileId}`);
    if (!file) throw new NotFoundError('File');
    const [row] = await this.db
      .select({ node: nodes, version: fileVersions })
      .from(nodes)
      .innerJoin(fileVersions, eq(fileVersions.id, nodes.currentVersionId))
      .where(and(eq(nodes.id, fileId), eq(nodes.kind, 'file')));
    if (!row) throw new NotFoundError('File');
    return row;
  }

  /** Folder listing inside a shared folder (the shared folder or one of its subfolders). */
  async sharedChildren(root: NodeRow, folderId: string | undefined) {
    const target = folderId ?? root.id;
    if (target !== root.id) {
      const [inside] = await this.db.execute<{ id: string }>(sql`
        with recursive tree as (
          select id from cloud.nodes where id = ${root.id}
          union all
          select n.id from cloud.nodes n join tree t on n.parent_id = t.id where n.trashed_at is null and n.kind = 'folder'
        )
        select id from tree where id = ${target}`);
      if (!inside) throw new NotFoundError('Folder');
    }
    return this.nodes.children(root.accountId, target);
  }
}
