// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-rbac/src/rbac.ts
// Responsibility:   Implements rbac.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Role-based access control of the administration portal. The matrix is the single source of truth:
 * the admin API asks `authorize` before every operation and never forwards one the role lacks.
 */

export const ROLES = ['owner', 'admin', 'helpdesk', 'auditor'] as const;
export type Role = (typeof ROLES)[number];

export const OPERATIONS = [
  'users.read',
  'users.lock',
  'domains.read',
  'domains.write',
  'mailboxes.read',
  'mailboxes.write',
  'aliases.write',
  'groups.write',
  'shared.write',
  'quarantine.read',
  'quarantine.release',
  /** Deleting quarantined messages; releasing them is `quarantine.release`. */
  'quarantine.write',
  'policies.read',
  'policies.write',
  'legal-hold.write',
  'trace.read',
  'audit.read',
  'monitoring.read',
  'admins.manage',
  /** The outgoing queue of the whole mail server; only platform roles pass the organization check. */
  'queue.read',
  'queue.write',
  /** DMARC and TLS-RPT summaries of a domain. */
  'reports.read',
] as const;
export type Operation = (typeof OPERATIONS)[number];

const READ: Operation[] = OPERATIONS.filter((operation) => operation.endsWith('.read'));

/** What each role may do; owners also manage other administrators. */
export const MATRIX: Record<Role, ReadonlySet<Operation>> = {
  owner: new Set(OPERATIONS),
  admin: new Set(OPERATIONS.filter((operation) => operation !== 'admins.manage')),
  helpdesk: new Set<Operation>([
    'users.read',
    'users.lock',
    'mailboxes.read',
    'domains.read',
    'quarantine.read',
    'quarantine.release',
    'trace.read',
    'monitoring.read',
    'queue.read',
    'reports.read',
  ]),
  auditor: new Set(READ),
};

/** Rank used to stop an administrator from granting more than they hold. */
const RANK: Record<Role, number> = { auditor: 1, helpdesk: 2, admin: 3, owner: 4 };

export interface Actor {
  subject: string;
  role: Role;
  /** Organization the role applies to; null for platform operators, who act across organizations. */
  organizationId: string | null;
}

export type Decision =
  { allowed: true } | { allowed: false; reason: 'operation' | 'organization' | 'escalation' | 'self' };

/** May the actor perform the operation on something that belongs to the target organization? */
export function authorize(actor: Actor, operation: Operation, targetOrganizationId: string | null): Decision {
  if (!MATRIX[actor.role].has(operation)) return { allowed: false, reason: 'operation' };
  if (actor.organizationId !== null && actor.organizationId !== targetOrganizationId)
    return { allowed: false, reason: 'organization' };
  return { allowed: true };
}

/**
 * May the actor give `target` the role `granted`? Requires `admins.manage` in the same organization, never
 * above the actor's own role, and never on the actor's own account (no self-promotion or self-demotion).
 */
export function authorizeGrant(
  actor: Actor,
  target: { subject: string; organizationId: string | null },
  granted: Role,
): Decision {
  const base = authorize(actor, 'admins.manage', target.organizationId);
  if (!base.allowed) return base;
  if (target.subject === actor.subject) return { allowed: false, reason: 'self' };
  if (RANK[granted] > RANK[actor.role]) return { allowed: false, reason: 'escalation' };
  return { allowed: true };
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
