// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/protected-message.tsx
// Responsibility:   Implements protected-message.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  type ClientTranslator,
  describeError,
  type CryptoService,
  openMessageContent,
  type OpenedContent,
  type ProtectedIndex,
  signatureKey,
  toBase64,
  toMessageView,
} from '@nexus-mail/client-core';
import { escapeHtml, frameDocument, MESSAGE_FRAME_SANDBOX, sanitizeEmailHtml } from '@nexus-mail/domain';
import type { Email, MailApi } from '@nexus-mail/jmap-client';
import { useEffect, useMemo, useState } from 'react';
import { currentTheme } from './message-frame';

export interface ProtectionServices {
  service: CryptoService;
  mail: Pick<MailApi, 'rawMessage'>;
  /** Where the text of an opened encrypted message is remembered for the search of this tab. */
  index: ProtectedIndex;
  translator: ClientTranslator;
}

/** The frame document of content opened on this device: no remote content, pictures of the message from memory. */
export function openedDocument(opened: OpenedContent, scheme: 'light' | 'dark'): string {
  const nonce = document.querySelector<HTMLElement & { nonce?: string }>('script[nonce]')?.nonce ?? '';
  const safe = (text: string) => (nonce ? text.replace(/<style(?=[\s>])/gi, `<style nonce="${nonce}"`) : text);
  const pictures = new Map(
    opened.attachments
      .filter((attachment) => attachment.cid !== null)
      .map((attachment) => [attachment.cid ?? '', `data:${attachment.type};base64,${toBase64(attachment.bytes)}`]),
  );
  const body =
    opened.html === null
      ? `<div style="white-space:pre-wrap">${escapeHtml(opened.text)}</div>`
      : safe(
          sanitizeEmailHtml(opened.html, window, {
            allowRemote: false,
            proxy: () => '',
            inline: (cid) => pictures.get(cid),
          }).html,
        );
  return frameDocument(body, '', scheme, undefined, nonce);
}

/**
 * Above an encrypted or signed message: says so, and opens the content on this device on request (ADR-0096). Nothing is
 * decrypted until the person presses the button, and the result stays in this page.
 */
export function ProtectedBanner(props: {
  email: Email;
  services: ProtectionServices;
  opened: OpenedContent | null;
  onOpened: (content: OpenedContent) => void;
}) {
  const { email, services, opened } = props;
  const t = services.translator.t;
  const view = useMemo(() => toMessageView(email), [email]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (view.encryption === 'none' && view.signature === null) return null;

  const protocol = view.encryption === 'smime' || view.signature === 'smime' ? 'smime' : 'openpgp';
  const name = protocol === 'smime' ? t('crypto.protocolSmime') : t('crypto.protocolOpenpgp');
  const signature = opened?.signature ?? null;
  const key = signature ? signatureKey(signature) : null;

  function open() {
    setBusy(true);
    setProblem(null);
    openMessageContent({ service: services.service, mail: services.mail, view, index: services.index })
      .then((content) => {
        if (content) props.onOpened(content);
      })
      .catch((error: unknown) => {
        const human = describeError(error);
        setProblem(t(human.key, human.params));
      })
      .finally(() => {
        setBusy(false);
      });
  }

  return (
    <div role="status" className="mx-6 mb-2 flex flex-col gap-1 rounded-lg bg-subtle px-3 py-2">
      <p>
        {view.encryption !== 'none'
          ? t('crypto.encryptedBanner', { protocol: name })
          : t('crypto.signedBanner', { protocol: name })}
      </p>
      {opened ? (
        <>
          {opened.encrypted ? <p>{t('crypto.decrypted')}</p> : null}
          {key ? <p>{t(key, { signer: signature?.signerEmail ? `: ${signature.signerEmail}` : '' })}</p> : null}
          {signature?.differsFromSender ? <p className="text-danger">{t('crypto.signatureDiffers')}</p> : null}
          {signature?.chainUnchecked ? <p className="text-muted">{t('crypto.chainUnchecked')}</p> : null}
        </>
      ) : (
        <button type="button" className="self-start font-semibold text-accent" disabled={busy} onClick={open}>
          {view.encryption !== 'none' ? t('crypto.decrypt') : t('crypto.verifySignature')}
        </button>
      )}
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
    </div>
  );
}

/** The opened content in a sandboxed frame of its own. */
export function OpenedFrame(props: { opened: OpenedContent; title: string; className: string }) {
  const scheme = currentTheme();
  const document = useMemo(() => openedDocument(props.opened, scheme), [props.opened, scheme]);
  return <iframe title={props.title} srcDoc={document} sandbox={MESSAGE_FRAME_SANDBOX} className={props.className} />;
}

/** A download link for an attachment of opened content: the bytes are in memory, so the link is a local object address. */
export function OpenedDownload({ attachment }: { attachment: OpenedContent['attachments'][number] }) {
  const href = useMemo(
    () => URL.createObjectURL(new Blob([attachment.bytes as BlobPart], { type: attachment.type })),
    [attachment],
  );
  useEffect(
    () => () => {
      URL.revokeObjectURL(href);
    },
    [href],
  );
  return (
    <a href={href} download={attachment.name}>
      {attachment.name}
    </a>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
