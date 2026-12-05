// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/remote-images.ts
// Responsibility:   Implements remote-images.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { imageMarkers, IMAGE_MARKER_HOST } from '@nexus-mail/domain';
import { toBase64 } from './bytes.js';
import type { ProxiedImage } from './server-proxy.js';

export interface EmbedLimits {
  /** Most images fetched for one message. */
  images: number;
  /** Most bytes of images embedded in one message. */
  bytes: number;
}

export const DEFAULT_EMBED_LIMITS: EmbedLimits = { images: 30, bytes: 8 * 1024 * 1024 };

/**
 * Replaces every marker address of a sanitised document (see `imageMarker`) with the image itself, a `data:` address,
 * fetched through `fetchImage`; an image that cannot be fetched, or would pass the limits, is dropped (an empty
 * `data:` address, so nothing is shown and nothing is requested from the sender).
 */
export async function embedRemoteImages(
  document: string,
  fetchImage: (url: string) => Promise<ProxiedImage>,
  limits: EmbedLimits = DEFAULT_EMBED_LIMITS,
): Promise<{ document: string; embedded: number; dropped: number }> {
  const replacement = new Map<string, string>();
  let total = 0;
  let dropped = 0;
  for (const { marker, address } of imageMarkers(document)) {
    if (address === null || replacement.size >= limits.images) {
      dropped += 1;
      continue;
    }
    try {
      const image = await fetchImage(address);
      if (total + image.bytes.length > limits.bytes) {
        dropped += 1;
        continue;
      }
      total += image.bytes.length;
      replacement.set(marker, `data:${image.type};base64,${toBase64(image.bytes)}`);
    } catch {
      dropped += 1;
    }
  }
  const pattern = new RegExp(`https://${IMAGE_MARKER_HOST.replaceAll('.', '\\.')}/\\?u=[0-9a-f]+`, 'g');
  return {
    document: document.replace(pattern, (marker) => replacement.get(marker) ?? 'data:,'),
    embedded: replacement.size,
    dropped,
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
