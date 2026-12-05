// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/read.ts
// Responsibility:   Implements read.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { MailApi } from '@nexus-mail/jmap-client';
import type { MessageView } from '../message-view.js';
import type { ProtectedIndex } from './search.js';
import type { CryptoService } from './service.js';
import type { OpenedContent } from './types.js';

/**
 * Opens the protected content of a message the person is reading. The source of the message is fetched only for a
 * message that is encrypted or signed, and only when the person asks (the screen calls this from a button); the result
 * is for the screen and is never handed to the assistant (`assistantMail` refuses such messages whatever happened here).
 */
export async function openMessageContent(input: {
  service: CryptoService;
  mail: Pick<MailApi, 'rawMessage'>;
  view: MessageView;
  /** Remembers the text of an encrypted message for the local search; absent where nothing may be kept. */
  index?: Pick<ProtectedIndex, 'note'> | undefined;
}): Promise<OpenedContent | null> {
  const { service, mail, view } = input;
  const opened = await openContent(service, mail, view);
  // Only an encrypted message needs the local index: the server finds the others by their text itself.
  if (opened?.encrypted && input.index) await input.index.note(view.id, opened.text).catch(() => undefined);
  return opened;
}

async function openContent(
  service: CryptoService,
  mail: Pick<MailApi, 'rawMessage'>,
  view: MessageView,
): Promise<OpenedContent | null> {
  const sender = view.from?.email ?? null;
  await service.noteAutocrypt(view.autocrypt, sender);
  if (view.encryption === 'pgp-inline' || (view.encryption === 'none' && view.signature === 'pgp' && view.blobId === '')) {
    return service.openText(view.text, sender);
  }
  if (view.encryption === 'none' && view.signature === null) return null;
  if (view.blobId === '') return service.openText(view.text, sender);
  const response = await mail.rawMessage(view.blobId, 'message.eml');
  const raw = new Uint8Array(await response.arrayBuffer());
  return service.open(raw, sender);
}

/** The text of a signature report for a screen: the key of `crypto.signature*`, and the address of the signer for the message. */
export function signatureKey(
  report: OpenedContent['signature'],
): 'crypto.signatureValid' | 'crypto.signatureInvalid' | 'crypto.signatureUnknown' | null {
  switch (report.state) {
    case 'valid':
      return 'crypto.signatureValid';
    case 'invalid':
      return 'crypto.signatureInvalid';
    case 'unknown-key':
      return 'crypto.signatureUnknown';
    case 'none':
      return null;
  }
}

/** The prefix of the blob IDs the attachments of an opened message get: their bytes are in memory, not on the server. */
const OPENED_PREFIX = 'opened:';

/**
 * The message as the reader shows it after the content was opened on this device: the text and HTML come from the
 * decrypted content, the attachments are served from memory. Nothing of it is stored or sent anywhere.
 */
export function viewOfOpened(
  view: MessageView,
  opened: OpenedContent,
): { view: MessageView; bytesOf: (blobId: string) => Uint8Array | null } {
  const entries = opened.attachments.map((attachment, index) => ({
    attachment,
    shown: {
      blobId: `${OPENED_PREFIX}${String(index)}`,
      name: attachment.name,
      type: attachment.type,
      size: attachment.bytes.length,
      cid: attachment.cid,
    },
  }));
  return {
    view: {
      ...view,
      text: opened.text,
      html: opened.html,
      attachments: entries.filter((entry) => entry.attachment.cid === null).map((entry) => entry.shown),
      inline: entries.filter((entry) => entry.attachment.cid !== null).map((entry) => entry.shown),
    },
    bytesOf: (blobId) => {
      if (!blobId.startsWith(OPENED_PREFIX)) return null;
      return opened.attachments[Number(blobId.slice(OPENED_PREFIX.length))]?.bytes ?? null;
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
