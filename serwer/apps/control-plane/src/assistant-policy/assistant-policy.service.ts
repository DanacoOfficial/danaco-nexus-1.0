import { Inject, Injectable } from '@nestjs/common';
import { SQL_POOL, type SqlPool } from '../database/database.js';
import { ControlPlaneStore } from '../database/store.js';
import { DomainProblem } from '../problem.js';

export interface AssistantPolicy {
  /** The assistant may use only the model running on this installation. */
  localOnly: boolean;
  /** Set by the organization of one of the person's mailboxes; the person cannot lift it. */
  organizationLocalOnly: boolean;
  /** Chosen by the person in the webmail settings. */
  userLocalOnly: boolean;
}

@Injectable()
export class AssistantPolicyService {
  constructor(
    @Inject(SQL_POOL) private readonly db: SqlPool,
    private readonly store: ControlPlaneStore,
  ) {}

  async effective(subject: string): Promise<AssistantPolicy> {
    const organization = await this.db.query<{ assistant_local_only: boolean }>(
      `SELECT o.assistant_local_only
       FROM mailboxes m
       JOIN domains d ON d.name = m.domain
       JOIN organizations o ON o.id = d.organization_id
       WHERE m.owner_subject = $1`,
      [subject],
    );
    const user = await this.db.query<{ local_only: boolean }>(
      'SELECT local_only FROM assistant_preferences WHERE subject = $1',
      [subject],
    );
    const organizationLocalOnly = organization.rows.some((row) => row.assistant_local_only);
    const userLocalOnly = user.rows[0]?.local_only ?? false;
    return { localOnly: organizationLocalOnly || userLocalOnly, organizationLocalOnly, userLocalOnly };
  }

  async setUser(subject: string, localOnly: boolean): Promise<AssistantPolicy> {
    await this.db.query(
      `INSERT INTO assistant_preferences (subject, local_only, updated_at) VALUES ($1, $2, now())
       ON CONFLICT (subject) DO UPDATE SET local_only = EXCLUDED.local_only, updated_at = EXCLUDED.updated_at`,
      [subject, localOnly],
    );
    await this.store.audit({
      actor: subject,
      action: 'assistant.preference',
      target: subject,
      details: { localOnly },
    });
    return this.effective(subject);
  }

  async organization(id: string): Promise<{ localOnly: boolean }> {
    const { rows } = await this.db.query<{ assistant_local_only: boolean }>(
      'SELECT assistant_local_only FROM organizations WHERE id = $1',
      [id],
    );
    if (!rows[0]) throw new DomainProblem(404, 'organization-not-found', 'Organization not found');
    return { localOnly: rows[0].assistant_local_only };
  }

  async setOrganization(id: string, localOnly: boolean, actor: string): Promise<{ localOnly: boolean }> {
    const result = await this.db.query('UPDATE organizations SET assistant_local_only = $2 WHERE id = $1', [
      id,
      localOnly,
    ]);
    if (Number(result.rowCount) === 0) {
      throw new DomainProblem(404, 'organization-not-found', 'Organization not found');
    }
    await this.store.audit({
      actor,
      action: 'organization.assistant-policy',
      target: id,
      details: { localOnly },
    });
    return { localOnly };
  }
}
