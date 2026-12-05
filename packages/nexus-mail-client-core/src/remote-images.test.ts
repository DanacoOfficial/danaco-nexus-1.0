// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/remote-images.test.ts
// Responsibility:   Implements remote-images.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { imageMarker } from '@nexus-mail/domain';
import { describe, expect, it } from 'vitest';
import { embedRemoteImages } from './remote-images.js';

const png = (size: number) => ({ type: 'image/png', bytes: new Uint8Array(size).fill(1) });

describe('remote images of a message on a phone', () => {
  it('replaces each marker with the image fetched through the server, once per address', async () => {
    const asked: string[] = [];
    const document = `<img src="${imageMarker('https://cdn.example.com/a.png?x=1&y=(2)')}"><div style="background:url('${imageMarker('https://cdn.example.com/a.png?x=1&y=(2)')}')">`;
    const result = await embedRemoteImages(document, (address) => {
      asked.push(address);
      return Promise.resolve(png(3));
    });
    expect(asked).toEqual(['https://cdn.example.com/a.png?x=1&y=(2)']);
    expect(result.document).not.toContain('nexus-image-proxy.invalid');
    expect(result.document.match(/data:image\/png;base64,/g)).toHaveLength(2);
    expect(result).toMatchObject({ embedded: 1, dropped: 0 });
  });

  it('drops what the server refuses and what passes the limits, so nothing reaches the sender', async () => {
    const document = [1, 2, 3].map((n) => `<img src="${imageMarker(`https://cdn.example.com/${String(n)}.png`)}">`).join('');
    const result = await embedRemoteImages(
      document,
      (address) => (address.endsWith('2.png') ? Promise.reject(new Error('refused')) : Promise.resolve(png(10))),
      { images: 5, bytes: 15 },
    );
    expect(result).toMatchObject({ embedded: 1, dropped: 2 });
    expect(result.document).toContain('src="data:,"');
    expect(result.document).not.toContain('cdn.example.com');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
