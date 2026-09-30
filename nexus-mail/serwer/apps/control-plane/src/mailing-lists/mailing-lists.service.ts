import { Inject, Injectable } from '@nestjs/common';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { z } from 'zod';
import { ControlPlaneStore } from '../database/store.js';
import { DomainsService } from '../domains/domains.service.js';
import { checkLocalPart, normalizeLocalPart, REJECTION_MESSAGES } from '../mailboxes/address-policy.js';
import { DomainProblem } from '../problem.js';
import { CLOCK, type Clock, STALWART } from '../tokens.js';

export interface MailingListView {
  id: string;
  address: string;
  recipients: string[];
  description: string | null;
}

const recipientSchema = z.email();

/**
 * Distribution lists expand on the mail server; their address shares the namespace of
 * mailboxes, so the same availability rules apply.
 */
@Injectable()
export class MailingListsService {
  constructor(
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly store: ControlPlaneStore,
    private readonly domains: DomainsService,
  ) {}

  private static recipients(values: readonly string[]): string[] {
    const unique = [...new Set(values.map((value) => value.trim().toLowerCase()))];
    for (const recipient of unique) {
      if (!recipientSchema.safeParse(recipient).success) {
        throw new DomainProblem(400, 'invalid-recipient', 'Invalid recipient address', recipient);
      }
    }
    return unique;
  }

  private static view(record: Record<string, unknown>, domain: string): MailingListView {
    return {
      id: String(record['id']),
      address: `${String(record['name'])}@${domain}`,
      recipients: Object.keys(Object(record['recipients']) as object).sort(),
      description: typeof record['description'] === 'string' ? record['description'] : null,
    };
  }

  async list(rawDomain: string): Promise<MailingListView[]> {
    const domain = (await this.domains.requireUsable(rawDomain)).name;
    const domainId = await this.stalwart.domainId(domain);
    const records = await this.stalwart.query('x:MailingList', { domainId }, [
      'name',
      'domainId',
      'recipients',
      'description',
    ]);
    return records
      .filter((record) => String(record['domainId']) === domainId)
      .map((record) => MailingListsService.view(record, domain));
  }

  async create(
    input: {
      localPart: string;
      domain: string;
      recipients: readonly string[];
      description?: string | undefined;
    },
    actor: string,
  ): Promise<MailingListView> {
    const domain = (await this.domains.requireUsable(input.domain)).name;
    const localPart = normalizeLocalPart(input.localPart);
    const rejection = checkLocalPart(localPart);
    const address = `${localPart}@${domain}`;
    if (rejection) {
      throw new DomainProblem(
        409,
        'address-unavailable',
        'Address not available',
        REJECTION_MESSAGES[rejection],
      );
    }
    if (await this.store.isAddressTaken(address, this.clock())) {
      throw new DomainProblem(
        409,
        'address-unavailable',
        'Address not available',
        'This address is not available.',
      );
    }
    const recipients = MailingListsService.recipients(input.recipients);
    const id = await this.stalwart.createMailingList(localPart, domain, recipients, input.description);
    await this.store.audit({
      actor,
      action: 'list.create',
      target: address,
      details: { recipients: recipients.length },
    });
    return { id, address, recipients: [...recipients].sort(), description: input.description ?? null };
  }

  async setRecipients(
    id: string,
    rawDomain: string,
    recipients: readonly string[],
    actor: string,
  ): Promise<MailingListView> {
    const list = (await this.list(rawDomain)).find((entry) => entry.id === id);
    if (!list) throw new DomainProblem(404, 'list-not-found', 'Mailing list not found');
    const unique = MailingListsService.recipients(recipients);
    await this.stalwart.setMailingListRecipients(id, unique);
    await this.store.audit({
      actor,
      action: 'list.recipients',
      target: list.address,
      details: { recipients: unique.length },
    });
    return { ...list, recipients: [...unique].sort() };
  }

  async remove(id: string, rawDomain: string, actor: string): Promise<void> {
    const list = (await this.list(rawDomain)).find((entry) => entry.id === id);
    if (!list) throw new DomainProblem(404, 'list-not-found', 'Mailing list not found');
    await this.stalwart.deleteMailingList(id);
    await this.store.audit({ actor, action: 'list.delete', target: list.address });
  }
}
