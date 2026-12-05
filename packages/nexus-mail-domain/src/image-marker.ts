// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/image-marker.ts
// Responsibility:   Implements image-marker.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Host that stands for "a remote image to be fetched by the server" in a sanitised document; it never resolves. */
export const IMAGE_MARKER_HOST = 'nexus-image-proxy.invalid';

const hex = (text: string): string =>
  Array.from(text, (character) => character.charCodeAt(0).toString(16).padStart(2, '0')).join('');

/**
 * Address that stands for `url` in a sanitised document. Apps that cannot let a message's images load straight from
 * their senders use it as the `proxy` of `sanitizeEmailHtml` and fetch the images themselves through the server.
 * Plain ASCII, so it survives every attribute and style rule.
 */
export function imageMarker(url: string): string {
  return `https://${IMAGE_MARKER_HOST}/?u=${hex(encodeURIComponent(url))}`;
}

/** Every marker of a document with the address it stands for (null when the marker is damaged). */
export function imageMarkers(document: string): { marker: string; address: string | null }[] {
  const found = new Map<string, string | null>();
  const pattern = new RegExp(`https://${IMAGE_MARKER_HOST.replaceAll('.', '\\.')}/\\?u=([0-9a-f]+)`, 'g');
  for (const match of document.matchAll(pattern)) {
    const marker = match[0];
    if (found.has(marker)) continue;
    try {
      const pairs = (match[1] ?? '').match(/../g) ?? [];
      found.set(marker, decodeURIComponent(pairs.map((pair) => String.fromCharCode(Number.parseInt(pair, 16))).join('')));
    } catch {
      found.set(marker, null);
    }
  }
  return [...found].map(([marker, address]) => ({ marker, address }));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
