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
