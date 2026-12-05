// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/message-frame.test.ts
// Responsibility:   Implements message-frame.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { MessageView } from '@nexus-mail/client-core';
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import { renderMessageFrame } from './message-frame.js';

const base: MessageView = {
  id: 'e',
  blobId: 'b-e',
  size: 100,
  threadId: 't',
  subject: 'x',
  from: null,
  to: [],
  cc: [],
  replyTo: [],
  receivedAt: '2026-10-01T08:00:00Z',
  sentAt: null,
  text: 'tekst <b>z</b> https://x.pl',
  html: null,
  attachments: [],
  inline: [],
  messageId: [],
  references: [],
  keywords: {},
  mailboxIds: {},
  senderWarnings: [],
  importance: null,
  receiptRequested: false,
  encryption: 'none',
  signature: null,
  autocrypt: null,
};

const options = {
  allowRemote: false,
  scheme: 'light' as const,
  proxy: (url: string) => `nmimg://localhost/${encodeURIComponent(url)}`,
  imageOrigin: 'nmimg://localhost',
  download: () => Promise.resolve(Uint8Array.from([1, 2, 3])),
  window: new JSDOM('').window as never,
};

describe('renderMessageFrame', () => {
  it('shows plain text safely with links', async () => {
    const { document, blockedRemote } = await renderMessageFrame(base, options);
    expect(document).toContain('&#60;b&#62;z&#60;/b&#62;');
    expect(document).toContain('<a href="https://x.pl">');
    expect(document).toContain('img-src data: blob: nmimg://localhost');
    expect(blockedRemote).toBe(0);
  });

  it('removes scripts and blocks remote images until allowed', async () => {
    const html =
      '<p>Hej</p><script>alert(1)</script><img src="https://t.example/p.png" width="200" height="100">';
    const blocked = await renderMessageFrame({ ...base, html }, options);
    expect(blocked.document).not.toContain('<script>');
    expect(blocked.document).not.toContain('https://t.example/p.png"');
    expect(blocked.blockedRemote).toBe(1);
    const allowed = await renderMessageFrame({ ...base, html }, { ...options, allowRemote: true });
    expect(allowed.document).toContain('nmimg://localhost/https%3A%2F%2Ft.example%2Fp.png');
    expect(allowed.blockedRemote).toBe(0);
  });

  it('puts inline images in as data addresses', async () => {
    const download = vi.fn(() => Promise.resolve(Uint8Array.from([1, 2, 3])));
    const view = {
      ...base,
      html: '<img src="cid:logo@x">',
      inline: [{ blobId: 'b', name: 'l.png', type: 'image/png', size: 3, cid: 'logo@x' }],
    };
    const { document } = await renderMessageFrame(view, { ...options, download });
    expect(download).toHaveBeenCalledTimes(1);
    expect(document).toContain('data:image/png;base64,AQID');
  });

  it('marks the dark scheme', async () => {
    const { document } = await renderMessageFrame(base, { ...options, scheme: 'dark' });
    expect(document).toContain('content="dark"');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
