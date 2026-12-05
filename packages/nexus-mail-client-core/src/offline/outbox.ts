// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/offline/outbox.ts
// Responsibility:   Implements outbox.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { MailApi } from '@nexus-mail/jmap-client';
import { Outbox, type OutboxEntry, type OutboxResult, type Store } from '@nexus-mail/sync';
import { fromBase64 } from '../bytes.js';
import { type ComposeFields, Composer, type Folders, toDraftInput } from '../composer.js';

/** A message written without a connection: what the outbox keeps until the server can take it. */
export interface QueuedMessage {
  kind: 'send' | 'draft';
  fields: ComposeFields;
  identityId: string;
  /** Moment to release a scheduled message (ISO 8601). */
  sendAt?: string;
  /** An encrypted or signed message: its bytes (base64) and envelope. The plain text is not kept next to it. */
  sealed?: { message: string; from: string; recipients: string[] };
  /**
   * The draft the delivery already stored on the server (noted by the outbox as soon as it exists). A retry continues
   * with that draft instead of storing a second copy, and does not send a message that already left.
   */
  deliveryDraftId?: string;
}

type DeliveryApi = Pick<
  MailApi,
  'identities' | 'saveDraft' | 'submit' | 'cancelSubmission' | 'updateEmails' | 'destroyEmails' | 'emails'
> &
  Partial<Pick<MailApi, 'importDraft'>>;

/**
 * Sends or saves a message that waited in the outbox, once the server can be reached. A message the server refuses
 * (an address that is not valid any more, a folder that is gone) throws, so the outbox keeps it with the reason.
 */
export function outboxDelivery(api: DeliveryApi, folders: () => Folders | null) {
  return async (
    entry: OutboxEntry<QueuedMessage>,
    remember: (change: Partial<QueuedMessage>) => Promise<void> = () => Promise.resolve(),
  ): Promise<void> => {
    const place = folders();
    if (!place) throw new Error('mailbox folders not loaded');
    const { fields, identityId, sendAt, sealed, deliveryDraftId: draftId } = entry.payload;
    const identities = (await api.identities()).list;
    // A message from the queue goes at once: there is nobody at the screen to press "Undo" (the webmail does the same).
    const composer = new Composer(api, place, { undoSeconds: 0 });
    if (draftId) {
      // An earlier attempt got as far as storing the draft. If it is still in Drafts it is continued; if it is gone from
      // there, the message was sent or the person deleted it, and sending it again would be wrong.
      const found = (await api.emails([draftId], ['mailboxIds'])).list[0];
      if (found && place.drafts in found.mailboxIds) composer.adopt(draftId);
      else if (entry.kind === 'send') return;
    }
    composer.onSaved = (id) => remember({ deliveryDraftId: id });
    if (sealed) {
      const bytes = fromBase64(sealed.message);
      if (entry.kind === 'draft') await composer.saveRawDraft(bytes);
      else
        await composer.sendRaw(bytes, {
          identityId,
          from: sealed.from,
          recipients: sealed.recipients,
          ...(sendAt ? { sendAt: new Date(sendAt) } : {}),
        });
      return;
    }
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
