// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/eml-import.test.ts
// Responsibility:   Implements eml-import.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { importMessage } from './eml-import.js';

describe('importMessage', () => {
  const raw = Uint8Array.from([70, 114, 111, 109]);

  it('uploads the bytes and files the message as read mail', async () => {
    const client = {
      upload: vi.fn(() => Promise.resolve({ blobId: 'b1', type: 'message/rfc822', size: 4 })),
      call: vi.fn(() => Promise.resolve({ created: { file: { id: 'e9' } }, notCreated: null })),
    };
    expect(await importMessage(client as never, 'a1', raw, 'inbox')).toBe('e9');
    expect(client.upload).toHaveBeenCalledWith('a1', raw, 'message/rfc822');
    expect(client.call).toHaveBeenCalledWith(
      'Email/import',
      {
        accountId: 'a1',
        emails: { file: { blobId: 'b1', mailboxIds: { inbox: true }, keywords: { $seen: true } } },
      },
      ['urn:ietf:params:jmap:mail'],
    );
  });

  it('names the reason when the server refuses the message', async () => {
    const refused = (notCreated: unknown) => ({
      upload: () => Promise.resolve({ blobId: 'b1', type: 't', size: 1 }),
      call: () => Promise.resolve({ created: null, notCreated }),
    });
    await expect(
      importMessage(refused({ file: { type: 'overQuota' } }) as never, 'a', raw, 'm'),
    ).rejects.toThrow('overQuota');
    await expect(importMessage(refused(null) as never, 'a', raw, 'm')).rejects.toThrow('unknown');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
