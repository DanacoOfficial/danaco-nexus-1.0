import { Inject, Injectable } from '@nestjs/common';
import { ConflictError, NotFoundError, ValidationError } from '@nexus/service-kit';
import { and, eq, gt, inArray } from 'drizzle-orm';
import { createHash, randomInt } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import { Clock } from '../common/clock.js';
import type { RequestMeta } from '../common/request-meta.js';
import { DATABASE, type Database } from '../database/db.js';
import { accounts, familyFilters, familyInvites, familyLinks } from '../database/schema.js';
import { type FamilyFilter, normalizeFilterHost } from '../sync/family-prefs.js';
import { SyncService } from '../sync/sync.service.js';

/** Invitation lifetime; the child enters the code on their own signed-in device. */
export const INVITE_TTL_MS = 15 * 60 * 1000;
export const MAX_FILTER_HOSTS = 500;
/** Unambiguous characters (no 0/O, 1/I/L). */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 10;

export interface ChildView {
  accountId: string;
  email: string;
  displayName: string;
  filter: FamilyFilter;
}

const hashCode = (code: string) =>
  createHash('sha256')
    .update(code.toUpperCase().replace(/[^A-Z0-9]/g, ''))
    .digest();

/**
 * Parent–child links and the child's content filter (ADR-0033). A parent invites with a one-time
 * code, the child accepts it signed in; the filter is stored here and written into the child's
 * sync store, where the browser reads it (ADR-0028).
 */
@Injectable()
export class FamilyService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly sync: SyncService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async createInvite(parentId: string, meta: RequestMeta) {
    const code = Array.from(
      { length: CODE_LENGTH },
      () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)],
    ).join('');
    const expiresAt = new Date(this.clock.now().getTime() + INVITE_TTL_MS);
    await this.db
      .insert(familyInvites)
      .values({ codeHash: hashCode(code), parentAccountId: parentId, expiresAt });
    await this.audit.record('family_invite_created', parentId, meta);
    return { code, expiresAt: expiresAt.toISOString() };
  }

  async acceptInvite(childId: string, code: string, meta: RequestMeta) {
    // Supervision is delivered as readable prefs; a sync passphrase would hide them.
    if (await this.sync.hasCustomPassphrase(childId)) {
      throw new ConflictError(
        'sync_passphrase_set',
        'Remove the sync passphrase from this account before joining a family',
      );
    }
    const parentId = await this.db.transaction(async (tx) => {
      const [invite] = await tx
        .delete(familyInvites)
        .where(
          and(
            eq(familyInvites.codeHash, hashCode(code)),
            gt(familyInvites.expiresAt, this.clock.now()),
          ),
        )
        .returning();
      if (!invite) throw new NotFoundError('Invitation');
      if (invite.parentAccountId === childId) {
        throw new ConflictError('own_invite', 'Use the code on the child account');
      }
      const [childIsParent] = await tx
        .select({ id: familyLinks.childAccountId })
        .from(familyLinks)
        .where(eq(familyLinks.parentAccountId, childId))
        .limit(1);
      if (childIsParent) {
        throw new ConflictError('account_is_parent', 'A parent account cannot become a child');
      }
      await tx
        .insert(familyLinks)
        .values({ parentAccountId: invite.parentAccountId, childAccountId: childId })
        .onConflictDoNothing();
      await tx.insert(familyFilters).values({ childAccountId: childId }).onConflictDoNothing();
      return invite.parentAccountId;
    });
    await this.sync.applyFamilyFilter(childId);
    await this.audit.record('family_link_accepted', childId, meta, { parentId });
    await this.audit.record('family_link_created', parentId, meta, { childId });
  }

  async listChildren(parentId: string): Promise<ChildView[]> {
    const rows = await this.db
      .select({
        accountId: accounts.id,
        email: accounts.email,
        displayName: accounts.displayName,
        mode: familyFilters.mode,
        allowedHosts: familyFilters.allowedHosts,
        blockedHosts: familyFilters.blockedHosts,
      })
      .from(familyLinks)
      .innerJoin(accounts, eq(accounts.id, familyLinks.childAccountId))
      .innerJoin(familyFilters, eq(familyFilters.childAccountId, familyLinks.childAccountId))
      .where(eq(familyLinks.parentAccountId, parentId))
      .orderBy(accounts.displayName);
    return rows.map(({ mode, allowedHosts, blockedHosts, ...child }) => ({
      ...child,
      filter: { mode, allowedHosts, blockedHosts },
    }));
  }

  private async requireLink(parentId: string, childId: string) {
    const [link] = await this.db
      .select()
      .from(familyLinks)
      .where(
        and(eq(familyLinks.parentAccountId, parentId), eq(familyLinks.childAccountId, childId)),
      );
    // Not linked and non-existent look the same to the caller.
    if (!link) throw new NotFoundError('Child');
  }

  async setFilter(parentId: string, childId: string, input: FamilyFilter, meta: RequestMeta) {
    await this.requireLink(parentId, childId);
    const errors: { pointer: string; detail: string }[] = [];
    const normalize = (hosts: string[], field: string) =>
      [
        ...new Set(
          hosts.map((host, i) => {
            const normalized = normalizeFilterHost(host);
            if (!normalized) errors.push({ pointer: `/${field}/${i}`, detail: 'Not a host name' });
            return normalized ?? '';
          }),
        ),
      ].sort();
    const filter: FamilyFilter = {
      mode: input.mode,
      allowedHosts: normalize(input.allowedHosts, 'allowedHosts'),
      blockedHosts: normalize(input.blockedHosts, 'blockedHosts'),
    };
    if (filter.mode === 'allowlist' && filter.allowedHosts.length === 0 && errors.length === 0) {
      errors.push({
        pointer: '/allowedHosts',
        detail: 'An allowlist needs at least one site, or every site is blocked',
      });
    }
    if (errors.length) throw new ValidationError(errors);
    if (await this.sync.hasCustomPassphrase(childId)) {
      throw new ConflictError(
        'sync_passphrase_set',
        "The child's sync data is protected by a passphrase; the filter cannot be delivered",
      );
    }
    await this.db
      .update(familyFilters)
      .set({ ...filter, updatedAt: this.clock.now() })
      .where(eq(familyFilters.childAccountId, childId));
    await this.sync.applyFamilyFilter(childId);
    await this.audit.record('family_filter_changed', parentId, meta, {
      childId,
      mode: filter.mode,
      allowed: filter.allowedHosts.length,
      blocked: filter.blockedHosts.length,
    });
    return filter;
  }

  /**
   * Unlinks a child. The filter stays while another parent is linked; with the last parent gone the
   * child's profiles stay family profiles with the last filter until the child asks for a reset
   * (ADR-0033: removing supervision must not happen silently on the child's devices).
   */
  async removeChild(parentId: string, childId: string, meta: RequestMeta) {
    await this.requireLink(parentId, childId);
    await this.db
      .delete(familyLinks)
      .where(
        and(eq(familyLinks.parentAccountId, parentId), eq(familyLinks.childAccountId, childId)),
      );
    await this.audit.record('family_link_removed', parentId, meta, { childId });
  }

  /** Parents of the account, for the child's own view. */
  async parentsOf(childId: string) {
    const links = await this.db
      .select({ parentId: familyLinks.parentAccountId })
      .from(familyLinks)
      .where(eq(familyLinks.childAccountId, childId));
    if (!links.length) return [];
    return this.db
      .select({ accountId: accounts.id, displayName: accounts.displayName })
      .from(accounts)
      .where(
        inArray(
          accounts.id,
          links.map((l) => l.parentId),
        ),
      );
  }
}
