// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/patch.ts
// Responsibility:   Implements patch.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { StoredObject } from './store.js';

/**
 * Applies a JMAP patch object (RFC 8620 §5.3) to a local copy: keys are JSON pointers relative to
 * the object (`keywords/$seen`, `mailboxIds/abc`), a `null` value removes the addressed member.
 * Pointer escaping `~1` (/) and `~0` (~) is honoured.
 */
export function applyPatch(object: StoredObject, patch: Record<string, unknown>): StoredObject {
  const result = structuredClone(object) as Record<string, unknown>;
  for (const [pointer, value] of Object.entries(patch)) {
    const path = pointer.split('/').map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'));
    let target = result;
    for (const part of path.slice(0, -1)) {
      const next = target[part];
      if (typeof next !== 'object' || next === null) target[part] = {};
      target = target[part] as Record<string, unknown>;
    }
    const last = path[path.length - 1] ?? '';
    // A JMAP patch removes a member by setting it to null; Reflect keeps the dynamic delete explicit.
    if (value === null) Reflect.deleteProperty(target, last);
    else target[last] = structuredClone(value);
  }
  return result as StoredObject;
}

/**
 * Merges two patches of the same object in order: later keys win, and a later patch of a parent
 * (`keywords`) replaces earlier patches of its children (`keywords/$seen`) because it overwrites
 * the whole member.
 */
export function mergePatches(
  earlier: Record<string, unknown>,
  later: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(earlier)) {
    const overwritten = Object.keys(later).some(
      (laterKey) => key === laterKey || key.startsWith(`${laterKey}/`),
    );
    if (!overwritten) merged[key] = value;
  }
  return { ...merged, ...later };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
