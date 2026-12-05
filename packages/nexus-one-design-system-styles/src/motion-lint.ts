// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/src/motion-lint.ts
// Responsibility:   Implements motion-lint.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Enforces the motion rule "animate only transform and opacity": transitions must list only
 * those properties and keyframes may only set them. Anything else causes layout or paint on
 * every frame and is rejected at test time.
 */
const ALLOWED = new Set(['transform', 'opacity']);

export interface MotionViolation {
  kind: 'transition' | 'keyframes' | 'transition-all';
  detail: string;
}

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Splits a transition list on top-level commas (easing functions contain commas too). */
function splitTopLevel(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of value) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts;
}

function transitionedProperties(value: string): string[] {
  return splitTopLevel(value)
    .map((part) => part.trim().split(/\s+/)[0] ?? '')
    .filter((name) => name.length > 0);
}

export function findMotionViolations(input: string): MotionViolation[] {
  const css = stripComments(input);
  const violations: MotionViolation[] = [];

  for (const match of css.matchAll(/(?<![\w-])transition(-property)?\s*:\s*([^;}]+)/g)) {
    const isPropertyList = match[1] !== undefined;
    const value = match[2]!.trim();
    if (value === 'none') continue;
    for (const property of transitionedProperties(value)) {
      if (property === 'all') {
        violations.push({ kind: 'transition-all', detail: value });
      } else if (!ALLOWED.has(property)) {
        violations.push({
          kind: 'transition',
          detail: isPropertyList ? property : `${property} in "${value}"`,
        });
      }
    }
  }

  for (const match of css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)) {
    const [, name, body] = match;
    for (const declaration of body!.matchAll(/([\w-]+)\s*:/g)) {
      const property = declaration[1]!;
      if (!ALLOWED.has(property)) {
        violations.push({ kind: 'keyframes', detail: `${name}: ${property}` });
      }
    }
  }
  return violations;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
