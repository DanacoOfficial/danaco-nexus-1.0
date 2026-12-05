// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/message-frame/message-frame.tsx
// Responsibility:   Implements message-frame.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState } from 'react';
import { convertFileSrc } from '@tauri-apps/api/core';
import { type AttachmentView, type MessageView } from '@nexus-mail/client-core';
import { MESSAGE_FRAME_SANDBOX } from '@nexus-mail/domain';
import { renderMessageFrame } from '../../message-frame.js';
import './message-frame.css';

export interface MessageFrameProps {
  view: MessageView;
  title: string;
  allowRemote: boolean;
  dark: boolean;
  download: (attachment: AttachmentView) => Promise<Uint8Array>;
  /** Number of remote resources left out, so the reader can offer to load them. */
  onBlocked: (count: number) => void;
}

const REMOTE_IMAGE_SCHEME = 'nmimg';

/**
 * The body of a message in an isolated frame (no scripts, no same-origin access, content policy of its own).
 * Remote images come through the shell's `nmimg:` scheme, only after the person allowed them.
 */
export function MessageFrame({ view, title, allowRemote, dark, download, onBlocked }: MessageFrameProps) {
  const [srcdoc, setSrcdoc] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    const origin = new URL(convertFileSrc('x', REMOTE_IMAGE_SCHEME)).origin;
    void renderMessageFrame(view, {
      allowRemote,
      scheme: dark ? 'dark' : 'light',
      proxy: (url) => convertFileSrc(url, REMOTE_IMAGE_SCHEME),
      imageOrigin: origin,
      download,
      window,
    }).then((frame) => {
      if (!current) return;
      setSrcdoc(frame.document);
      onBlocked(frame.blockedRemote);
    });
    return () => {
      current = false;
    };
  }, [view, allowRemote, dark, download, onBlocked]);

  return (
    <iframe
      className="message-frame"
      title={title}
      sandbox={MESSAGE_FRAME_SANDBOX}
      referrerPolicy="no-referrer"
      srcDoc={srcdoc ?? ''}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
