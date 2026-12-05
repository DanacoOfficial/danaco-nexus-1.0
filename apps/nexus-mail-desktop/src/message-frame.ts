// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/message-frame.ts
// Responsibility:   Implements message-frame.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { inlineImageSources, type MessageView, textToHtml } from '@nexus-mail/client-core';
import { frameDocument, sanitizeEmailHtml } from '@nexus-mail/domain';

export interface FrameOptions {
  /** Remote images were allowed for this message. */
  allowRemote: boolean;
  scheme: 'light' | 'dark';
  /** Address under which the shell serves a remote image (the `nmimg:` scheme). */
  proxy: (url: string) => string;
  /** Origin of `proxy` addresses, for the image rule of the frame's content policy. */
  imageOrigin: string;
  /** Bytes of an inline part, for `cid:` references. */
  download: Parameters<typeof inlineImageSources>[2];
  /** The DOM that sanitising runs in. */
  window: Parameters<typeof sanitizeEmailHtml>[1];
}

export interface RenderedFrame {
  /** Document for the `srcdoc` of the sandboxed frame. */
  document: string;
  /** Remote resources left out; above zero the reader offers to load them. */
  blockedRemote: number;
}

/**
 * The document a message is shown in: sanitised (scripts, forms and trackers removed, remote content blocked
 * unless allowed), placed in a frame whose own content policy forbids scripts and network access.
 */
export async function renderMessageFrame(view: MessageView, options: FrameOptions): Promise<RenderedFrame> {
  if (view.html === null) {
    return {
      document: frameDocument(textToHtml(view.text), options.imageOrigin, options.scheme),
      blockedRemote: 0,
    };
  }
  const inline = await inlineImageSources(view, view.html, options.download);
  const result = sanitizeEmailHtml(view.html, options.window, {
    allowRemote: options.allowRemote,
    proxy: options.proxy,
    inline: (cid) => inline.get(cid),
  });
  return {
    document: frameDocument(result.html, options.imageOrigin, options.scheme),
    blockedRemote: result.blockedRemote,
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
