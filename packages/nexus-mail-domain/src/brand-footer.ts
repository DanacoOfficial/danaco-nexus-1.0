// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/brand-footer.ts
// Responsibility:   Implements brand-footer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { escapeHtml } from './bodies.js';

/** Side of the mark in the footer of a message: the book of the mark sets 52 px (PNG 1x, 2x, 3x). */
export const FOOTER_MARK_SIZE = 52;

/**
 * The footer of Nexus Mail for a signature or a template: the mark and a line of text under it. `imageSrc` is the
 * image `email/signature-mark@3x.png` of the brand set as a `data:image/png;base64,` URL, which the editor turns into
 * an inline part (`cid:`) when the message is sent; the image is shown 52 px wide and high, so the margin around the
 * mark stays the one the book prescribes (a quarter of the side of the tile).
 */
export function brandFooterHtml(imageSrc: string, text: string): string {
  const size = String(FOOTER_MARK_SIZE);
  return `<p><img src="${escapeHtml(imageSrc)}" alt="Nexus Mail" width="${size}" height="${size}"><br>${escapeHtml(text)}</p>`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
