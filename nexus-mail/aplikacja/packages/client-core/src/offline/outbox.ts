import type { MailApi } from '@nexus-mail/jmap-client';
import { Outbox, type OutboxEntry, type OutboxResult, type Store } from '@nexus-mail/sync';
import { type ComposeFields, Composer, type Folders, toDraftInput } from '../composer.js';

/** A message written without a connection: what the outbox keeps until the server can take it. */
export interface QueuedMessage {
  kind: 'send' | 'draft';
  fields: ComposeFields;
  identityId: string;
  /** Moment to release a scheduled message (ISO 8601). */
  sendAt?: string;
}

type DeliveryApi = Pick<
  MailApi,
  'identities' | 'saveDraft' | 'submit' | 'cancelSubmission' | 'updateEmails' | 'destroyEmails'
>;

/**
 * Sends or saves a message that waited in the outbox, once the server can be reached. A message the server refuses
 * (an address that is not valid any more, a folder that is gone) throws, so the outbox keeps it with the reason.
 */
export function outboxDelivery(api: DeliveryApi, folders: () => Folders | null) {
  return async (entry: OutboxEntry<QueuedMessage>): Promise<void> => {
    const place = folders();
    if (!place) throw new Error('mailbox folders not loaded');
    const { fields, identityId, sendAt } = entry.payload;
    const identities = (await api.identities()).list;
    const composer = new Composer(api, place);
    if (entry.kind === 'draft') await composer.saveDraft(toDraftInput(fields, identities, { forDraft: true }));
    else await composer.send(toDraftInput(fields, identities), identityId, sendAt ? new Date(sendAt) : undefined);
  };
}

/** The messages of the person that wait for a connection, kept in the replica of this device. */
export class MessageOutbox {
  private readonly outbox: Outbox<QueuedMessage>;

  constructor(store: Store, now?: () => number) {
    this.outbox = new Outbox<QueuedMessage>(store, now);
  }

  /** Keeps a message; keeping the same id again replaces it, and sending turns a draft into a send. */
  keep(id: string, message: QueuedMessage): Promise<void> {
    return this.outbox.put(id, message.kind, message);
  }

  drop(id: string): Promise<void> {
    return this.outbox.remove(id);
  }

  list(): Promise<OutboxEntry<QueuedMessage>[]> {
    return this.outbox.list();
  }

  /** Messages waiting to leave: the ones the server has not refused. */
  async waiting(): Promise<number> {
    return (await this.outbox.list()).filter((entry) => entry.failure === null).length;
  }

  /** Messages the server refused, which wait for the person to retry or discard them. */
  async refused(): Promise<OutboxEntry<QueuedMessage>[]> {
    return (await this.outbox.list()).filter((entry) => entry.failure !== null);
  }

  retry(id: string): Promise<void> {
    return this.outbox.retry(id);
  }

  /** Delivers the queue in order; offline it stays as it is. */
  flush(api: DeliveryApi, folders: () => Folders | null): Promise<OutboxResult> {
    return this.outbox.flush(outboxDelivery(api, folders));
  }
}
