// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/signed-image.ts
// Responsibility:   Implements signed-image.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createHmac, timingSafeEqual } from 'node:crypto';

/** How long an image link signed in a rendered message stays valid. */
export const IMAGE_LINK_SECONDS = 15 * 60;

function signature(key: Buffer, url: string, expires: number): string {
  const linkKey = createHmac('sha256', key).update('nexus-mail image link').digest();
  return createHmac('sha256', linkKey)
    .update(`${String(expires)}\n${url}`)
    .digest('base64url');
}

/** Stands in for the session cookie, which the sandboxed reader frame does not send. */
export function signedImageLink(key: Buffer, url: string, now = Date.now()): string {
  const expires = Math.floor(now / 1000) + IMAGE_LINK_SECONDS;
  return `/api/image-proxy?url=${encodeURIComponent(url)}&exp=${String(expires)}&sig=${signature(key, url, expires)}`;
}

/** Whether the query carries an unexpired signature of its `url`. */
export function validImageLink(key: Buffer, query: URLSearchParams, now = Date.now()): boolean {
  const url = query.get('url');
  const given = query.get('sig');
  const expires = Number(query.get('exp'));
  if (!url || !given || !Number.isInteger(expires) || expires * 1000 < now) return false;
  const expected = Buffer.from(signature(key, url, expires));
  const actual = Buffer.from(given);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
