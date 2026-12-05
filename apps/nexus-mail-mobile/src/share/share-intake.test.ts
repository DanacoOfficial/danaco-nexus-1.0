// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/share/share-intake.test.ts
// Responsibility:   Implements share-intake.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Identity } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { composeFromLink, composeFromShare } from './share-intake';

const identity = { id: 'id1', name: 'Jan', email: 'jan@x.pl', textSignature: 'Jan' } as Identity;

describe('composeFromShare', () => {
  it('puts the shared text and link in the body above the signature', () => {
    const { fields } = composeFromShare(
      { text: ' Zobacz to ', webUrl: 'https://x.pl/a', title: ' Artykuł ' },
      identity,
    );
    expect(fields).toMatchObject({ subject: 'Artykuł', identityId: 'id1' });
    expect(fields.text).toBe('Zobacz to\n\nhttps://x.pl/a\n\n-- \nJan');
  });

  it('does not repeat a link that is also the text', () => {
    expect(composeFromShare({ text: 'https://x.pl/a', webUrl: 'https://x.pl/a' }, identity).fields.text).toBe(
      'https://x.pl/a\n\n-- \nJan',
    );
  });

  it('lists shared files for upload and keeps the empty body for them', () => {
    const { fields, files } = composeFromShare(
      { files: [{ path: '/tmp/a.png', fileName: 'a.png', mimeType: 'image/png', size: 5 }] },
      identity,
    );
    expect(files).toEqual([{ path: '/tmp/a.png', name: 'a.png', type: 'image/png' }]);
    expect(fields.subject).toBe('');
    expect(fields.text).toBe('\n\n-- \nJan');
  });

  it('copes with nothing shared', () => {
    expect(composeFromShare({}, identity).files).toEqual([]);
  });
});

describe('composeFromLink', () => {
  it('fills a message from mailto and from the compose link of the widget', () => {
    expect(composeFromLink('mailto:a@x.pl?subject=Hej', identity)).toMatchObject({
      to: 'a@x.pl',
      subject: 'Hej',
    });
    expect(composeFromLink('pl.danaco-core.nexus-mail://compose', identity)).toMatchObject({ to: '' });
  });

  it('ignores other links', () => {
    expect(composeFromLink('https://x.pl', identity)).toBeNull();
    expect(composeFromLink('pl.danaco-core.nexus-mail://mail', identity)).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
