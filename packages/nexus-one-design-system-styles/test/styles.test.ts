// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/test/styles.test.ts
// Responsibility:   Implements styles.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { baseCss, componentCss, findMotionViolations, stateLayerCss } from '../src/index';

const tokensCss = readFileSync(
  new URL('../../nexus-one-design-system-tokens/dist/css/tokens.css', import.meta.url),
  'utf8',
);
const definedTokens = new Set([...tokensCss.matchAll(/--(nx-[\w-]+):/g)].map((m) => m[1]));

/** Component-local custom properties set at runtime by the component (each has a fallback). */
const runtimeProperties = new Set([
  'nx-tab-x',
  'nx-tab-width',
  'nx-progress',
  'nx-menu-origin',
  'nx-index',
]);

describe('component stylesheets', () => {
  const all = `${baseCss}\n${componentCss}`;

  it('animate only transform and opacity', () => {
    expect(findMotionViolations(all)).toEqual([]);
  });

  it('reference only existing design tokens', () => {
    const referenced = [...all.matchAll(/var\(--(nx-[\w-]+)/g)].map((m) => m[1]!);
    const unknown = [...new Set(referenced)].filter(
      (name) => !definedTokens.has(name) && !runtimeProperties.has(name),
    );
    expect(unknown).toEqual([]);
  });

  it('use no raw colors outside the token system', () => {
    const withoutComments = all.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(withoutComments.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi)).toBeNull();
  });

  it('provide styles for every component block', () => {
    for (const block of [
      'button',
      'icon-button',
      'field',
      'checkbox',
      'switch',
      'dialog',
      'menu',
      'tooltip',
      'toast',
      'tabs',
      'card',
      'badge',
      'avatar',
      'alert',
      'empty-state',
      'spinner',
      'progress',
    ]) {
      expect(all).toContain(`.nx-${block}`);
    }
  });

  it('builds hover and press state layers for a selector', () => {
    const css = stateLayerCss('.x');
    expect(css).toContain('.x::before');
    expect(css).toContain(
      ".x:hover:not(:disabled, [aria-disabled='true'])::before { opacity: var(--nx-opacity-state-hover); }",
    );
  });
});

describe('findMotionViolations', () => {
  it('accepts transform and opacity transitions with easing functions', () => {
    expect(
      findMotionViolations(
        '.a { transition: transform 1s cubic-bezier(0.2, 0, 0, 1), opacity 2s; }',
      ),
    ).toEqual([]);
    expect(findMotionViolations('.a { transition: none; transition-property: opacity; }')).toEqual(
      [],
    );
  });

  it('rejects other transitioned properties and transition: all', () => {
    expect(findMotionViolations('.a { transition: background-color 1s; }')).toEqual([
      { kind: 'transition', detail: 'background-color in "background-color 1s"' },
    ]);
    expect(findMotionViolations('.a { transition-property: width, opacity; }')).toEqual([
      { kind: 'transition', detail: 'width' },
    ]);
    expect(findMotionViolations('.a { transition: all 1s }')).toEqual([
      { kind: 'transition-all', detail: 'all 1s' },
    ]);
  });

  it('rejects keyframes animating layout or paint properties', () => {
    expect(
      findMotionViolations(
        '@keyframes grow { from { width: 0; opacity: 0; } to { width: 10px; } }',
      ),
    ).toEqual([
      { kind: 'keyframes', detail: 'grow: width' },
      { kind: 'keyframes', detail: 'grow: width' },
    ]);
  });

  it('ignores commented-out rules and unrelated properties', () => {
    expect(
      findMotionViolations('/* .a { transition: width 1s; } */ .b { transition-duration: 1s; }'),
    ).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
