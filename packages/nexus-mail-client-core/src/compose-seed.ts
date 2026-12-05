// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/compose-seed.ts
// Responsibility:   Implements compose-seed.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email, GetResponse, Identity } from '@nexus-mail/jmap-client';
import { type ComposeFields, forwardFields, mailtoFields, newFields, replyFields } from './composer.js';
import { toMessageView } from './message-view.js';
import type { ClientTranslator } from './messages.js';

/** What a message screen is asked to open: a blank message, a link, a reply, a forward, a draft or ready fields. */
export type ComposeSeed =
  | { kind: 'new' }
  | { kind: 'mailto'; url: string }
  | { kind: 'reply'; emailId: string; all: boolean }
  | { kind: 'forward'; emailId: string }
  | { kind: 'draft'; emailId: string }
  /** Fields filled elsewhere, for example by an assistant proposal. */
  | { kind: 'fields'; fields: Partial<ComposeFields> };

export interface SeedContext {
  identity: Identity;
  translator: ClientTranslator;
  loadEmail: (id: string) => Promise<GetResponse<Email>>;
}

/** The form a seed asks for, and the id of the saved draft when the window continues one. */
export async function seedToFields(
  seed: ComposeSeed,
  context: SeedContext,
): Promise<{ fields: ComposeFields; draftId: string | null }> {
  const { identity, translator } = context;
  const original = async (id: string) => {
    const email = (await context.loadEmail(id)).list[0];
    if (!email) throw new Error(`message ${id} is gone`);
    return email;
  };
  switch (seed.kind) {
    case 'new':
      return { fields: newFields(identity), draftId: null };
    case 'mailto':
      return { fields: mailtoFields(seed.url, identity) ?? newFields(identity), draftId: null };
    case 'fields':
      return { fields: { ...newFields(identity), ...seed.fields }, draftId: null };
    case 'reply': {
      const view = toMessageView(await original(seed.emailId));
      return { fields: replyFields(view, identity, seed.all, translator), draftId: null };
    }
    case 'forward': {
      const view = toMessageView(await original(seed.emailId));
      return { fields: forwardFields(view, identity, translator), draftId: null };
    }
    case 'draft': {
      const email = await original(seed.emailId);
      const view = toMessageView(email);
      const list = (addresses: Email['to']) =>
        (addresses ?? [])
          .map((entry) => (entry.name ? `${entry.name} <${entry.email}>` : entry.email))
          .join(', ');
      return {
        draftId: email.id,
        fields: {
          ...newFields(identity),
          to: list(email.to),
          cc: list(email.cc),
          bcc: list(email.bcc),
          subject: email.subject ?? '',
          text: view.text,
          inReplyTo: email.inReplyTo ?? [],
          references: email.references ?? [],
          attachments: view.attachments.map((attachment) => ({
            blobId: attachment.blobId,
            type: attachment.type,
            name: attachment.name,
            size: attachment.size,
          })),
        },
      };
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
