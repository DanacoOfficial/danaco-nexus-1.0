// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/tokens.ts
// Responsibility:   Implements tokens.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Minimal W3C Design Tokens (DTCG) reader: flattens groups into dotted paths and resolves
 * `{path.to.token}` aliases. Style Dictionary produces the published outputs; this reader lets
 * tests and the React Native build see the same resolved values without a second toolchain.
 */
export interface TokenLeaf {
  readonly $value: unknown;
  readonly $type?: string;
}

export type TokenTree = { readonly [key: string]: TokenTree | TokenLeaf | string | undefined };

export interface ResolvedToken {
  readonly path: string;
  readonly type: string | undefined;
  readonly value: unknown;
}

const ALIAS = /^\{([^{}]+)\}$/;

function isLeaf(node: unknown): node is TokenLeaf {
  return typeof node === 'object' && node !== null && '$value' in node;
}

export function flattenTokens(tree: TokenTree, prefix = '', inheritedType?: string): Map<string, TokenLeaf> {
  const tokens = new Map<string, TokenLeaf>();
  const groupType = typeof tree.$type === 'string' ? tree.$type : inheritedType;
  for (const [key, node] of Object.entries(tree)) {
    if (key.startsWith('$') || typeof node !== 'object') continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (isLeaf(node)) {
      const type = node.$type ?? groupType;
      tokens.set(path, type === undefined ? { $value: node.$value } : { $value: node.$value, $type: type });
    } else {
      for (const [childPath, leaf] of flattenTokens(node, path, groupType)) tokens.set(childPath, leaf);
    }
  }
  return tokens;
}

export function resolveTokens(...trees: TokenTree[]): Map<string, ResolvedToken> {
  const leaves = new Map<string, TokenLeaf>();
  for (const tree of trees) for (const [path, leaf] of flattenTokens(tree)) leaves.set(path, leaf);

  const resolved = new Map<string, ResolvedToken>();
  const resolve = (path: string, chain: readonly string[]): ResolvedToken => {
    const cached = resolved.get(path);
    if (cached) return cached;
    if (chain.includes(path)) throw new Error(`Circular token alias: ${[...chain, path].join(' -> ')}`);
    const leaf = leaves.get(path);
    if (!leaf) throw new Error(`Unknown token "${path}" referenced by ${chain.join(' -> ')}`);
    const alias = typeof leaf.$value === 'string' ? ALIAS.exec(leaf.$value)?.[1] : undefined;
    const target = alias === undefined ? undefined : resolve(alias, [...chain, path]);
    const token: ResolvedToken = {
      path,
      type: leaf.$type ?? target?.type,
      value: target ? target.value : leaf.$value,
    };
    resolved.set(path, token);
    return token;
  };
  for (const path of leaves.keys()) resolve(path, []);
  return resolved;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
