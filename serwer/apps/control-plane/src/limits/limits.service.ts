import { Inject, Injectable } from '@nestjs/common';
import type { SendingLimitRule, StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { ControlPlaneStore, type LimitScope, type SendingLimits } from '../database/store.js';
import { DomainProblem } from '../problem.js';
import { STALWART } from '../tokens.js';

const SAFE_SENDER = /^[a-z0-9._@-]+$/;

/** Stalwart condition selecting mail sent by the given authenticated addresses or from the given domains. */
function condition(scope: LimitScope, senders: readonly string[]): string {
  const variable = scope === 'mailbox' ? 'authenticated_as' : 'sender_domain';
  const terms = senders
    .filter((sender) => SAFE_SENDER.test(sender))
    .map((sender) => `${variable} == '${sender}'`);
  return terms.length === 1 ? (terms[0] ?? 'false') : `(${terms.join(' || ') || 'false'})`;
}

/**
 * Sending limits of organizations and mailboxes (F13): daily recipients, the largest message and
 * recipients per message. They are kept here and pushed to the mail server as rules next to the
 * platform defaults; empty values keep the defaults.
 */
@Injectable()
export class LimitsService {
  constructor(
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    private readonly store: ControlPlaneStore,
  ) {}

  async organization(id: string): Promise<SendingLimits> {
    await this.requireOrganization(id);
    return this.store.sendingLimits('organization', id);
  }

  async setOrganization(id: string, limits: SendingLimits, actor: string): Promise<SendingLimits> {
    await this.requireOrganization(id);
    return this.change('organization', id, limits, actor);
  }

  async mailbox(id: string): Promise<SendingLimits> {
    await this.requireMailbox(id);
    return this.store.sendingLimits('mailbox', id);
  }

  async setMailbox(id: string, limits: SendingLimits, actor: string): Promise<SendingLimits> {
    await this.requireMailbox(id);
    return this.change('mailbox', id, limits, actor);
  }

  /**
   * Pushes every stored limit to the mail server. Run it after the plan was applied (which restores the
   * defaults) and after an organization gained or lost a domain.
   */
  async apply(): Promise<{ rules: number }> {
    const rules = (await this.store.sendingLimitTargets()).map((target): SendingLimitRule => ({
      label: target.scope === 'mailbox' ? target.id : `organization ${target.id}`,
      condition: condition(target.scope, target.senders),
      ...target.limits,
    }));
    await this.stalwart.applySendingLimits(rules);
    return { rules: rules.length };
  }

  private async change(
    scope: LimitScope,
    id: string,
    limits: SendingLimits,
    actor: string,
  ): Promise<SendingLimits> {
    await this.store.setSendingLimits(scope, id, limits);
    await this.apply();
    await this.store.audit({ actor, action: `${scope}.limits`, target: id, details: { ...limits } });
    return limits;
  }

  private async requireOrganization(id: string): Promise<void> {
    if ((await this.store.organizationRetention(id)) === undefined) {
      throw new DomainProblem(404, 'organization-not-found', 'Organization not found');
    }
  }

  private async requireMailbox(id: string): Promise<void> {
    const mailbox = await this.store.mailbox(id);
    if (mailbox?.kind !== 'user') throw new DomainProblem(404, 'mailbox-not-found', 'Mailbox not found');
  }
}
