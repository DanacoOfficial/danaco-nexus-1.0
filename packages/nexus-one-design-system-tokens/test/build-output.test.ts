// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-tokens/test/build-output.test.ts
// Responsibility:   Implements build-output.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';

const dist = new URL('../dist/', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, dist), 'utf8');
const tokensDir = new URL('../tokens/', import.meta.url);

type TokenNode = { [key: string]: TokenNode | unknown };

function collectTokens(node: TokenNode, path: string[] = [], out: [string, TokenNode][] = []) {
  if ('$value' in node) {
    out.push([path.join('.'), node]);
    return out;
  }
  for (const [key, child] of Object.entries(node)) {
    if (!key.startsWith('$')) collectTokens(child as TokenNode, [...path, key], out);
  }
  return out;
}

describe('token sources', () => {
  const files = ['primitives', 'semantic', 'themes'].flatMap((dir) =>
    readdirSync(new URL(`${dir}/`, tokensDir))
      .filter((f) => f.endsWith('.json'))
      .map((f) => `${dir}/${f}`),
  );

  it('every token declares a W3C $type', () => {
    const untyped = files.flatMap((file) =>
      collectTokens(JSON.parse(readFileSync(new URL(file, tokensDir), 'utf8')) as TokenNode)
        .filter(([, t]) => typeof t.$type !== 'string')
        .map(([name]) => `${file}:${name}`),
    );
    expect(untyped).toEqual([]);
  });

  it('all themes define exactly the same semantic tokens', () => {
    const names = (theme: string) =>
      collectTokens(
        JSON.parse(readFileSync(new URL(`themes/${theme}.json`, tokensDir), 'utf8')) as TokenNode,
      )
        .map(([n]) => n)
        .sort();
    const light = names('light');
    for (const theme of ['dark', 'amoled', 'midnight']) expect(names(theme)).toEqual(light);
  });
});

describe('CSS output', () => {
  const css = read('css/tokens.css');

  it('defines every themed custom property in every theme block', () => {
    const blocks = css.split(/\n\n/);
    const light = blocks.find((b) => b.startsWith(":root,\n[data-nx-theme='light']"))!;
    const properties = [...light.matchAll(/--(nx-[\w-]+):/g)].map((m) => m[1]);
    expect(properties.length).toBeGreaterThan(40);
    for (const theme of ['dark', 'amoled', 'midnight']) {
      const block = blocks.find((b) => b.startsWith(`[data-nx-theme='${theme}']`))!;
      for (const property of properties) expect(block).toContain(`--${property}:`);
    }
  });

  it('never leaves unresolved references', () => {
    expect(css).not.toMatch(/\{[a-z-]+\.[a-z0-9.-]+\}/);
    expect(read('tailwind/theme.css')).not.toMatch(/\{[a-z-]+\./);
  });
});

describe('Chromium header', () => {
  it('compiles as C++20 against SkColor', () => {
    const work = mkdtempSync(join(tmpdir(), 'nx-tokens-'));
    onTestFinished(() => rmSync(work, { recursive: true, force: true }));
    const skia = join(work, 'third_party/skia/include/core');
    mkdirSync(skia, { recursive: true });
    writeFileSync(
      join(skia, 'SkColor.h'),
      [
        '#include <cstdint>',
        'using SkColor = uint32_t;',
        'constexpr SkColor SkColorSetARGB(unsigned a, unsigned r, unsigned g, unsigned b) {',
        '  return (a << 24) | (r << 16) | (g << 8) | b;',
        '}',
      ].join('\n'),
    );
    writeFileSync(join(work, 'nexus_design_tokens.h'), read('chromium/nexus_design_tokens.h'));
    writeFileSync(
      join(work, 'check.cc'),
      [
        '#include "nexus_design_tokens.h"',
        'using namespace nexus::design_tokens;',
        'static_assert(GetColorTokens(Theme::kAmoled).bg_canvas == 0xff000000u);',
        'static_assert(GetColorTokens(Theme::kLight).bg_surface == 0xffffffffu);',
        'static_assert(kMotionDurationFastMs == 120);',
        'static_assert(kRadiusMdDip == 8);',
        'int main() { return 0; }',
      ].join('\n'),
    );
    const compiler = process.env.CXX ?? 'clang++';
    execFileSync(compiler, [
      '-std=c++20',
      '-fsyntax-only',
      '-Wall',
      '-Werror',
      `-I${work}`,
      join(work, 'check.cc'),
    ]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
