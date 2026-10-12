import type { MailApi } from '@nexus-mail/jmap-client';
import type { MessageView } from '../message-view.js';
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
}): Promise<OpenedContent | null> {
  const { service, mail, view } = input;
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
