// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/brand-mark.ts
// Responsibility:   Implements brand-mark.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { svg } from 'lit';

// Nexus One mark, direction "Satelita" on the "Laguna" gradient (docs/design/wzorzec-nowa-karta.md).
// Interim copy for WebUI until the owner approves the logo and the brand package generates it.
const TILE =
  'M512.0 256.0L511.8 334.2L511.0 361.6L509.8 381.8L508.2 398.2L506.0 412.3L503.3 424.6L500.2 435.6L496.5 445.4L492.3 454.3L487.5 462.3L482.1 469.6L476.2 476.2L469.6 482.1L462.3 487.5L454.3 492.3L445.4 496.5L435.6 500.2L424.6 503.3L412.3 506.0L398.2 508.2L381.8 509.8L361.6 511.0L334.2 511.8L256.0 512.0L177.8 511.8L150.4 511.0L130.2 509.8L113.8 508.2L99.7 506.0L87.4 503.3L76.4 500.2L66.6 496.5L57.7 492.3L49.7 487.5L42.4 482.1L35.8 476.2L29.9 469.6L24.5 462.3L19.7 454.3L15.5 445.4L11.8 435.6L8.7 424.6L6.0 412.3L3.8 398.2L2.2 381.8L1.0 361.6L0.2 334.2L0.0 256.0L0.2 177.8L1.0 150.4L2.2 130.2L3.8 113.8L6.0 99.7L8.7 87.4L11.8 76.4L15.5 66.6L19.7 57.7L24.5 49.7L29.9 42.4L35.8 35.8L42.4 29.9L49.7 24.5L57.7 19.7L66.6 15.5L76.4 11.8L87.4 8.7L99.7 6.0L113.8 3.8L130.2 2.2L150.4 1.0L177.8 0.2L256.0 0.0L334.2 0.2L361.6 1.0L381.8 2.2L398.2 3.8L412.3 6.0L424.6 8.7L435.6 11.8L445.4 15.5L454.3 19.7L462.3 24.5L469.6 29.9L476.2 35.8L482.1 42.4L487.5 49.7L492.3 57.7L496.5 66.6L500.2 76.4L503.3 87.4L506.0 99.7L508.2 113.8L509.8 130.2L511.0 150.4L511.8 177.8Z';

/** The app mark; `orbit` animates the satellite (stops under prefers-reduced-motion). */
export function brandMark(id: string, orbit = false) {
  return svg`<svg viewBox="0 0 512 512" aria-hidden="true" class="brand-mark">
    <defs>
      <linearGradient id="${id}-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#14D2B8" /><stop offset="0.4" stop-color="#1FA8F0" /><stop offset="0.75" stop-color="#5B6CFF" /><stop offset="1" stop-color="#8B4DFF" /></linearGradient>
      <radialGradient id="${id}-glow" cx="25%" cy="12%" r="75%">
        <stop offset="0" stop-color="#fff" stop-opacity=".3" /><stop offset="1" stop-color="#fff" stop-opacity="0" />
      </radialGradient>
    </defs>
    <path d=${TILE} fill="url(#${id}-fill)" />
    <path d=${TILE} fill="url(#${id}-glow)" />
    <path d="M371.7 252A115.8 115.8 0 1 1 239.9 141.3" fill="none" stroke="#fff" stroke-width="73.1" stroke-linecap="round" />
    <circle cx="256" cy="256" r="39.6" fill="#fff" />
    <circle cx="330.4" cy="167.3" r="36.6" fill="#fff" class=${orbit ? 'brand-mark__satellite' : ''} />
  </svg>`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
