// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/message-frame.tsx
// Responsibility:   Implements message-frame.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  escapeHtml,
  frameDocument,
  messageHtml,
  messageText,
  MESSAGE_FRAME_SANDBOX,
  sanitizeEmailHtml,
} from '@nexus-mail/domain';
import type { Email } from '@nexus-mail/jmap-client';
import { useEffect, useMemo, useState } from 'react';

export function currentTheme(): 'light' | 'dark' {
  const theme = document.documentElement.dataset['theme'];
  return theme === 'dark' || theme === 'amoled' || theme === 'midnight' ? 'dark' : 'light';
}

/** The frame document of a message read from the local copy: no remote content, only what was stored. */
export function offlineDocument(email: Email, scheme: 'light' | 'dark'): string {
  const html = messageHtml(email);
  // The frame is `srcdoc`, so it inherits the policy of the page: styles run only with the nonce of the page.
  const nonce = document.querySelector<HTMLElement & { nonce?: string }>('script[nonce]')?.nonce ?? '';
  const safe = (text: string) => (nonce ? text.replace(/<style(?=[\s>])/gi, `<style nonce="${nonce}"`) : text);
  const body =
    html === null
      ? `<div style="white-space:pre-wrap">${escapeHtml(messageText(email))}</div>`
      : safe(
          sanitizeEmailHtml(html, window, { allowRemote: false, proxy: () => '', inline: () => undefined })
            .html,
        );
  return frameDocument(body, '', scheme, undefined, nonce);
}

export interface MessageFrameProps {
  accountId: string;
  email: Email;
  title: string;
  remote: boolean;
  /** Called with the number of remote images the server left out. */
  onBlocked: (count: number) => void;
  className: string;
}

/**
 * Message body in a sandboxed frame. The server renders it (`/api/render`, ADR-0020); when the
 * server cannot be reached the same message is rendered here from the stored copy.
 */
export function MessageFrame({ accountId, email, title, remote, onBlocked, className }: MessageFrameProps) {
  const [offline, setOffline] = useState(false);
  const scheme = currentTheme();
  const src = `/api/render?account=${encodeURIComponent(accountId)}&email=${encodeURIComponent(email.id)}&theme=${scheme}${remote ? '&remote=1' : ''}`;

  useEffect(() => {
    let cancelled = false;
    onBlocked(0);
    fetch(src, { method: 'HEAD' }).then(
      (response) => {
        if (cancelled) return;
        setOffline(false);
        onBlocked(Number(response.headers.get('x-nexus-blocked-remote') ?? '0'));
      },
      () => {
        if (!cancelled) setOffline(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [src, onBlocked]);

  const document = useMemo(() => (offline ? offlineDocument(email, scheme) : null), [offline, email, scheme]);
  return document === null ? (
    <iframe title={title} src={src} sandbox={MESSAGE_FRAME_SANDBOX} className={className} />
  ) : (
    <iframe title={title} srcDoc={document} sandbox={MESSAGE_FRAME_SANDBOX} className={className} />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
