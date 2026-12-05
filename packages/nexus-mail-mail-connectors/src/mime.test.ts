// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/mime.test.ts
// Responsibility:   Implements mime.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { composeRaw, htmlToText, parseAddressList, snippetOf } from './mime.js';

describe('composeRaw', () => {
  it('builds a message with headers, both bodies and threading fields', async () => {
    const raw = (
      await composeRaw({
        from: { name: 'Ala Kowalska', email: 'ala@example.pl' },
        to: [{ email: 'jan@example.com' }],
        cc: [],
        bcc: [{ email: 'ukryty@example.com' }],
        subject: 'Zażółć gęślą jaźń',
        text: 'Cześć',
        html: '<p>Cześć</p>',
        inReplyTo: '<a@b>',
        references: ['<a@b>'],
      })
    ).toString('utf8');
    expect(raw).toContain('In-Reply-To: <a@b>');
    expect(raw).toContain('multipart/alternative');
    expect(raw).toContain('To: jan@example.com');
    expect(raw).not.toContain('Bcc:');
  });

  it('builds a plain text message', async () => {
    const raw = (
      await composeRaw({
        from: { email: 'a@b.pl' },
        to: [{ email: 'c@d.pl' }],
        cc: [],
        bcc: [],
        subject: 's',
        text: 't',
      })
    ).toString('utf8');
    expect(raw).toContain('Content-Type: text/plain');
  });
});

describe('text helpers', () => {
  it('collapses whitespace in snippets and cuts them', () => {
    expect(snippetOf('  a \n\n b\tc ', 3)).toBe('a b');
  });

  it('turns HTML into text without scripts or styles', () => {
    expect(
      htmlToText(
        '<style>p{}</style><p>Jeden&nbsp;&amp; dwa</p><script>alert(1)</script><div>trzy<br>cztery</div>',
      ),
    ).toBe('Jeden & dwa\n\ntrzy\ncztery');
  });

  it('parses address lists with names, quotes and bare addresses', () => {
    expect(
      parseAddressList('"Kowalski, Jan" <jan@example.com>, ala@example.pl, Ewa <ewa@example.org>, broken'),
    ).toEqual([
      { name: 'Kowalski, Jan', email: 'jan@example.com' },
      { email: 'ala@example.pl' },
      { name: 'Ewa', email: 'ewa@example.org' },
    ]);
    expect(parseAddressList('')).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
