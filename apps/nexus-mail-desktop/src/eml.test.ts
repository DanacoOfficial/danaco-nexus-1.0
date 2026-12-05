// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/eml.test.ts
// Responsibility:   Implements eml.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { parseEml } from './eml.js';

const message = [
  'From: Anna Nowak <anna@example.com>',
  'To: Jan <jan@example.com>, ola@example.com',
  'Cc: kasia@example.com',
  'Subject: =?UTF-8?Q?Zaproszenie_na_spotkanie?=',
  'Date: Mon, 12 Oct 2026 09:00:00 +0200',
  'Message-ID: <abc@example.com>',
  'References: <r1@example.com> <r2@example.com>',
  'MIME-Version: 1.0',
  'Content-Type: multipart/mixed; boundary="B"',
  '',
  '--B',
  'Content-Type: text/plain; charset=utf-8',
  '',
  'Cześć, w załączniku plan.',
  '--B',
  'Content-Type: application/pdf; name="plan.pdf"',
  'Content-Disposition: attachment; filename="plan.pdf"',
  'Content-Transfer-Encoding: base64',
  '',
  'JVBERi0=',
  '--B--',
  '',
].join('\r\n');

describe('parseEml', () => {
  it('reads headers, body and attachments of a file', async () => {
    const { view, attachmentBytes } = await parseEml(new TextEncoder().encode(message));
    expect(view).toMatchObject({
      subject: 'Zaproszenie na spotkanie',
      from: { name: 'Anna Nowak', email: 'anna@example.com' },
      to: [
        { name: 'Jan', email: 'jan@example.com' },
        { name: null, email: 'ola@example.com' },
      ],
      cc: [{ name: null, email: 'kasia@example.com' }],
      receivedAt: '2026-10-12T07:00:00.000Z',
      text: expect.stringContaining('Cześć, w załączniku plan.'),
      html: null,
      messageId: ['<abc@example.com>'],
      references: ['<r1@example.com>', '<r2@example.com>'],
    });
    expect(view.attachments).toEqual([
      { blobId: 'file:0', name: 'plan.pdf', type: 'application/pdf', size: 5, cid: null },
    ]);
    expect([...(attachmentBytes.get('file:0') ?? [])]).toEqual([37, 80, 68, 70, 45]);
  });

  it('copes with a message that has almost no headers', async () => {
    const { view } = await parseEml(new TextEncoder().encode('Subject: x\r\n\r\ntekst'));
    expect(view).toMatchObject({
      subject: 'x',
      from: null,
      to: [],
      references: [],
      messageId: [],
      receivedAt: '1970-01-01T00:00:00.000Z',
    });
  });

  it('keeps inline images with a content id apart from attachments', async () => {
    const related = [
      'From: a@example.com',
      'Content-Type: multipart/related; boundary="R"',
      '',
      '--R',
      'Content-Type: text/html; charset=utf-8',
      '',
      '<img src="cid:logo@x">',
      '--R',
      'Content-Type: image/png',
      'Content-ID: <logo@x>',
      'Content-Disposition: inline; filename="logo.png"',
      'Content-Transfer-Encoding: base64',
      '',
      'iVBORw==',
      '--R--',
      '',
    ].join('\r\n');
    const { view } = await parseEml(new TextEncoder().encode(related));
    expect(view.html).toContain('cid:logo@x');
    expect(view.attachments).toEqual([]);
    expect(view.inline).toMatchObject([{ cid: 'logo@x', type: 'image/png' }]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
