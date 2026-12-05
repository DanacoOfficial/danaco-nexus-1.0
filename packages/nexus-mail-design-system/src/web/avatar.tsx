// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/avatar.tsx
// Responsibility:   Implements avatar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Colours of avatar backgrounds; each pairs with white text at 4.5:1 or better (WCAG AA). */
export const AVATAR_COLORS = [
  '#0B7378',
  '#B3261E',
  '#1B6E3E',
  '#8A4F00',
  '#0A2F38',
  '#095B69',
  '#3F424D',
  '#08475C',
] as const;

/** Stable colour for a person: the same address gets the same colour on every device. */
export function avatarColor(seed: string): string {
  let hash = 0;
  for (const character of seed.toLowerCase()) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length] ?? AVATAR_COLORS[0];
}

/** One or two letters: first letters of the first and last word of the name, or of the address. */
export function initials(name: string | null, email: string): string {
  const words = (name ?? '')
    .replace(/["'()]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const first = words[0];
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  if (first) return `${Array.from(first)[0] ?? ''}${last ? (Array.from(last)[0] ?? '') : ''}`.toUpperCase();
  return (Array.from(email)[0] ?? '?').toUpperCase();
}

export interface AvatarProps {
  name: string | null;
  email: string;
  size?: number;
}

export function Avatar({ name, email, size = 32 }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className="nm-avatar"
      style={{
        width: size,
        height: size,
        background: avatarColor(email),
        fontSize: Math.round(size * 0.42),
      }}
    >
      {initials(name, email)}
    </span>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
