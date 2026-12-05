// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/icons.tsx
// Responsibility:   Implements icons.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
const base = {
  width: 14,
  height: 14,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
} as const;

export type IconName = 'clip' | 'flag' | 'pin' | 'clock' | 'alert';

/** Small line icons of the message list; the meaning is carried by the text label next to them. */
export function Icon({ name }: { name: IconName }) {
  switch (name) {
    case 'clip':
      return (
        <svg {...base}>
          <path d="M11.5 7.5 7 12a2.5 2.5 0 0 1-3.5-3.5l5-5a1.7 1.7 0 0 1 2.4 2.4l-5 5a.9.9 0 0 1-1.3-1.3L9 5" />
        </svg>
      );
    case 'flag':
      return (
        <svg {...base}>
          <path d="M4 14V2.5M4 3h8l-1.5 2.5L12 8H4" />
        </svg>
      );
    case 'pin':
      return (
        <svg {...base}>
          <path d="M9.5 2.5 13.5 6.5 11 7l-2 3-1-1-4 4M9 3.5 7 6 4.5 6.5 9.5 11.5" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...base}>
          <circle cx="8" cy="8" r="6" />
          <path d="M8 4.5V8l2.5 1.5" />
        </svg>
      );
    case 'alert':
      return (
        <svg {...base}>
          <path d="M8 2 14.5 13.5h-13zM8 6.5v3M8 11.6v.1" />
        </svg>
      );
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
