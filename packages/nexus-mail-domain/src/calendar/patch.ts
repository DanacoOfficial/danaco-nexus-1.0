// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/patch.ts
// Responsibility:   Implements patch.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
const SERVER_OWNED = new Set(['id', 'uid', 'created', 'updated', 'recurrenceId']);

/**
 * JMAP patch that turns `before` into `after`: every top-level property that differs is replaced,
 * and one that is gone is set to null. Server-owned properties are never touched.
 */
export function changesBetween(before: object, after: object): Record<string, unknown> {
  const old = before as Record<string, unknown>;
  const next = after as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const key of new Set([...Object.keys(old), ...Object.keys(next)])) {
    if (SERVER_OWNED.has(key)) continue;
    const value = next[key];
    if (JSON.stringify(old[key]) !== JSON.stringify(value)) patch[key] = value === undefined ? null : value;
  }
  return patch;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
