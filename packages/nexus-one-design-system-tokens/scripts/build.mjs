// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-tokens/scripts/build.mjs
// Responsibility:   Implements build.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Builds the W3C design tokens into every consumer format:
//   dist/css/tokens.css        CSS custom properties (4 themes, prefers-color-scheme, reduced motion)
//   dist/tailwind/theme.css    Tailwind CSS 4 @theme mapping onto the custom properties
//   dist/ts/tokens.js|.d.ts    resolved values per theme for TypeScript consumers
//   dist/chromium/*.h|.json    SkColor tables and constants for the browser frame (C++)
// Style Dictionary resolves references and applies transforms; files are written here so the
// output layout (theme selectors, C++ structs) stays under our control.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import StyleDictionary from 'style-dictionary';
import {
  themeNames,
  themeDependentRoots,
  renderCss,
  renderTailwind,
  renderTypeScript,
  renderChromiumHeader,
} from './render.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = `${root}dist`;

const px = (value) => (value.unit === 'px' ? `${value.value}px` : `${value.value}${value.unit}`);

StyleDictionary.registerTransform({
  name: 'nexus/value/css',
  type: 'value',
  transitive: true,
  filter: (token) =>
    ['dimension', 'duration', 'cubicBezier', 'fontFamily', 'shadow', 'typography'].includes(
      token.$type,
    ),
  transform: (token) => {
    const value = token.$value;
    switch (token.$type) {
      case 'dimension':
      case 'duration':
        return typeof value === 'object' ? px(value) : value;
      case 'cubicBezier':
        return Array.isArray(value) ? `cubic-bezier(${value.join(', ')})` : value;
      case 'fontFamily':
        // Only names containing spaces need quotes; generic families (system-ui, sans-serif) must stay bare.
        return Array.isArray(value)
          ? value.map((f) => (/\s/.test(f) ? `"${f}"` : f)).join(', ')
          : value;
      case 'shadow': {
        const layers = Array.isArray(value) ? value : [value];
        if (layers.some((layer) => typeof layer !== 'object')) return value;
        return layers
          .map((l) =>
            [
              l.inset ? 'inset' : '',
              px(l.offsetX),
              px(l.offsetY),
              px(l.blur),
              px(l.spread),
              l.color,
            ]
              .filter(Boolean)
              .join(' '),
          )
          .join(', ');
      }
      case 'typography': {
        if (typeof value !== 'object') return value;
        const size = typeof value.fontSize === 'object' ? px(value.fontSize) : value.fontSize;
        const lineHeight =
          typeof value.lineHeight === 'object' ? px(value.lineHeight) : value.lineHeight;
        return `${value.fontWeight} ${size}/${lineHeight} ${value.fontFamily}`;
      }
      default:
        return value;
    }
  },
});

StyleDictionary.registerTransformGroup({
  name: 'nexus/css',
  transforms: ['name/kebab', 'nexus/value/css'],
});

async function resolveTheme(theme) {
  const sd = new StyleDictionary({
    source: [
      `${root}tokens/primitives/*.json`,
      `${root}tokens/semantic/*.json`,
      `${root}tokens/themes/${theme}.json`,
    ],
    usesDtcg: true,
    log: { verbosity: 'silent', warnings: 'disabled' },
    platforms: { css: { transformGroup: 'nexus/css', prefix: 'nx' } },
  });
  const { allTokens } = await sd.getPlatformTokens('css');
  return allTokens.map((token) => ({
    name: token.name,
    path: token.path,
    type: token.$type,
    value: token.$value,
    original: token.original.$value,
    themed: themeDependentRoots.includes(token.path[0]),
  }));
}

const resolved = {};
for (const theme of themeNames) {
  resolved[theme] = await resolveTheme(theme);
}

const outputs = {
  'css/tokens.css': renderCss(resolved),
  'tailwind/theme.css': renderTailwind(resolved.light),
  'ts/tokens.js': renderTypeScript(resolved).js,
  'ts/tokens.d.ts': renderTypeScript(resolved).dts,
  'chromium/nexus_design_tokens.h': renderChromiumHeader(resolved),
  'chromium/nexus_design_tokens.json': `${JSON.stringify(
    Object.fromEntries(
      themeNames.map((t) => [
        t,
        Object.fromEntries(
          resolved[t].filter((x) => x.type === 'color').map((x) => [x.path.join('.'), x.value]),
        ),
      ]),
    ),
    null,
    2,
  )}\n`,
};

for (const [file, content] of Object.entries(outputs)) {
  const target = `${dist}/${file}`;
  mkdirSync(target.slice(0, target.lastIndexOf('/')), { recursive: true });
  writeFileSync(target, content);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
