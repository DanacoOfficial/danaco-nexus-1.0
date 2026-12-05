// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/stores.ts
// Responsibility:   Implements stores.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Actor, isRole, type Role } from '@nexus-mail/rbac';
import type { SqlClient } from './database.js';

export interface RoleAssignment {
  subject: string;
  organizationId: string | null;
  role: Role;
}

/** Portal roles (ADR-0025): one role per person and organization; `null` is the platform. */
export class RoleStore {
  constructor(private readonly db: SqlClient) {}

  async rolesOf(subject: string): Promise<RoleAssignment[]> {
    const { rows } = await this.db.query<{ organization_id: string | null; role: string }>(
      'SELECT organization_id, role FROM portal_roles WHERE subject = $1 ORDER BY organization_id NULLS FIRST',
      [subject],
    );
    return rows.flatMap((row) =>
      isRole(row.role) ? [{ subject, organizationId: row.organization_id, role: row.role }] : [],
    );
  }

  /** The actor for a request about `organizationId`: the platform role wins over an organization role. */
  async actorFor(subject: string, organizationId: string | null): Promise<Actor | null> {
    const roles = await this.rolesOf(subject);
    const platform = roles.find((entry) => entry.organizationId === null);
    const local = roles.find(
      (entry) => entry.organizationId !== null && entry.organizationId === organizationId,
    );
    const chosen = platform ?? local;
    return chosen ? { subject, role: chosen.role, organizationId: chosen.organizationId } : null;
  }

  async members(organizationId: string | null): Promise<RoleAssignment[]> {
    const { rows } = await this.db.query<{ subject: string; role: string }>(
      organizationId === null
        ? 'SELECT subject, role FROM portal_roles WHERE organization_id IS NULL ORDER BY subject'
        : 'SELECT subject, role FROM portal_roles WHERE organization_id = $1 ORDER BY subject',
      organizationId === null ? [] : [organizationId],
    );
    return rows.flatMap((row) =>
      isRole(row.role) ? [{ subject: row.subject, organizationId, role: row.role }] : [],
    );
  }

  async grant(assignment: RoleAssignment, grantedBy: string | null): Promise<void> {
    await this.db.query(
      `DELETE FROM portal_roles WHERE subject = $1 AND coalesce(organization_id, '') = coalesce($2, '')`,
      [assignment.subject, assignment.organizationId],
    );
    await this.db.query(
      'INSERT INTO portal_roles (subject, organization_id, role, granted_by) VALUES ($1, $2, $3, $4)',
      [assignment.subject, assignment.organizationId, assignment.role, grantedBy],
    );
  }

  async revoke(subject: string, organizationId: string | null): Promise<boolean> {
    const result = await this.db.query(
      `DELETE FROM portal_roles WHERE subject = $1 AND coalesce(organization_id, '') = coalesce($2, '')`,
      [subject, organizationId],
    );
    return (result.rowCount ?? 0) > 0;
  }

  /** Accounts listed in PLATFORM_OWNERS become platform owners on first sign-in (ADR-0025). */
  async bootstrapPlatformOwner(subject: string): Promise<void> {
    if ((await this.rolesOf(subject)).some((entry) => entry.organizationId === null)) return;
    await this.grant({ subject, organizationId: null, role: 'owner' }, null);
  }
}

export interface AuditEntry {
  actor: string;
  role: Role | null;
  operation: string;
  organizationId: string | null;
  target: string | null;
  outcome: 'allowed' | 'denied' | 'failed';
  reason?: string;
}

export interface AuditRecord extends AuditEntry {
  id: string;
  at: string;
}

/** Every portal operation, allowed or not; the target is an identifier, never personal data. */
export class AuditStore {
  constructor(private readonly db: SqlClient) {}

  async record(entry: AuditEntry): Promise<void> {
    await this.db.query(
      'INSERT INTO portal_audit (actor, role, operation, organization_id, target, outcome, reason) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [
        entry.actor,
        entry.role,
        entry.operation,
        entry.organizationId,
        entry.target,
        entry.outcome,
        entry.reason ?? null,
      ],
    );
  }

  /** Refused operations about an organization recorded at or after `since`. */
  async countDenied(organizationId: string, since: Date): Promise<number> {
    const { rows } = await this.db.query<{ count: string | number }>(
      "SELECT count(*) AS count FROM portal_audit WHERE organization_id = $1 AND outcome = 'denied' AND at >= $2",
      [organizationId, since.toISOString()],
    );
    return Number(rows[0]?.count ?? 0);
  }

  async list(organizationId: string | null, limit: number): Promise<AuditRecord[]> {
    const { rows } = await this.db.query<{
      id: string | number;
      at: Date;
      actor: string;
      role: string | null;
      operation: string;
      organization_id: string | null;
      target: string | null;
      outcome: AuditEntry['outcome'];
      reason: string | null;
    }>(
      organizationId === null
        ? 'SELECT * FROM portal_audit ORDER BY id DESC LIMIT $1'
        : 'SELECT * FROM portal_audit WHERE organization_id = $2 ORDER BY id DESC LIMIT $1',
      organizationId === null ? [limit] : [limit, organizationId],
    );
    return rows.map((row) => ({
      id: String(row.id),
      at: new Date(row.at).toISOString(),
      actor: row.actor,
      role: isRole(row.role) ? row.role : null,
      operation: row.operation,
      organizationId: row.organization_id,
      target: row.target,
      outcome: row.outcome,
      ...(row.reason ? { reason: row.reason } : {}),
    }));
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
