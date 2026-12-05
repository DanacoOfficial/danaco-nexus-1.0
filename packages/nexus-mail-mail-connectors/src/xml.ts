// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/xml.ts
// Responsibility:   Implements xml.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { ConnectorError } from './types.js';

export interface XmlNode {
  /** Local name without the namespace prefix. */
  name: string;
  attributes: Record<string, string>;
  children: XmlNode[];
  text: string;
}

const MAX_DEPTH = 40;
const MAX_NODES = 200_000;
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|[a-z]{2,4});/g, (match, entity: string) => {
    if (entity.startsWith('#')) {
      const code =
        entity[1] === 'x' ? Number.parseInt(entity.slice(2), 16) : Number.parseInt(entity.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[entity] ?? match;
  });
}

function local(name: string): string {
  const colon = name.indexOf(':');
  return colon === -1 ? name : name.slice(colon + 1);
}

function fail(): never {
  throw new ConnectorError('protocol', 'The server sent malformed XML.');
}

function attributesOf(source: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const match of source.matchAll(/([A-Za-z_][\w.:-]*)\s*=\s*("([^"]*)"|'([^']*)')/g)) {
    const raw = match[1] ?? '';
    if (raw === 'xmlns' || raw.startsWith('xmlns:')) continue;
    attributes[local(raw)] = decode(match[3] ?? match[4] ?? '');
  }
  return attributes;
}

/**
 * Parser for the SOAP and configuration documents of mail servers. Document type declarations are
 * refused (no entity expansion, no external resources); depth and node count are capped; namespace
 * prefixes are dropped. It does not validate beyond well-formed nesting.
 */
export function parseXml(source: string): XmlNode {
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) fail();
  const root: XmlNode = { name: '#document', attributes: {}, children: [], text: '' };
  const stack: XmlNode[] = [root];
  let nodes = 0;
  let position = 0;
  while (position < source.length) {
    const open = source.indexOf('<', position);
    const top = stack.at(-1) ?? fail();
    if (open === -1) {
      top.text += decode(source.slice(position));
      break;
    }
    if (open > position) top.text += decode(source.slice(position, open));
    if (source.startsWith('<!--', open)) {
      const end = source.indexOf('-->', open + 4);
      if (end === -1) fail();
      position = end + 3;
    } else if (source.startsWith('<![CDATA[', open)) {
      const end = source.indexOf(']]>', open + 9);
      if (end === -1) fail();
      top.text += source.slice(open + 9, end);
      position = end + 3;
    } else if (source.startsWith('<?', open)) {
      const end = source.indexOf('?>', open + 2);
      if (end === -1) fail();
      position = end + 2;
    } else {
      const end = source.indexOf('>', open);
      if (end === -1) fail();
      const body = source.slice(open + 1, end);
      if (body.startsWith('/')) {
        const closing = local(body.slice(1).trim());
        if (stack.length < 2 || top.name !== closing) fail();
        stack.pop();
      } else {
        const selfClosing = body.endsWith('/');
        const inner = selfClosing ? body.slice(0, -1) : body;
        const nameEnd = inner.search(/\s/);
        const rawName = nameEnd === -1 ? inner : inner.slice(0, nameEnd);
        if (!/^[A-Za-z_][\w.:-]*$/.test(rawName)) fail();
        nodes += 1;
        if (nodes > MAX_NODES || stack.length > MAX_DEPTH) fail();
        const node: XmlNode = {
          name: local(rawName),
          attributes: nameEnd === -1 ? {} : attributesOf(inner.slice(nameEnd)),
          children: [],
          text: '',
        };
        top.children.push(node);
        if (!selfClosing) stack.push(node);
      }
      position = end + 1;
    }
  }
  if (stack.length !== 1) fail();
  return root;
}

export function child(node: XmlNode | undefined, name: string): XmlNode | undefined {
  return node?.children.find((entry) => entry.name === name);
}

export function children(node: XmlNode | undefined, name: string): XmlNode[] {
  return node?.children.filter((entry) => entry.name === name) ?? [];
}

/** First descendant (depth first) with the given local name. */
export function find(node: XmlNode | undefined, name: string): XmlNode | undefined {
  if (!node) return undefined;
  for (const entry of node.children) {
    if (entry.name === name) return entry;
    const nested = find(entry, name);
    if (nested) return nested;
  }
  return undefined;
}

export function findAll(node: XmlNode | undefined, name: string): XmlNode[] {
  if (!node) return [];
  return node.children.flatMap((entry) => [...(entry.name === name ? [entry] : []), ...findAll(entry, name)]);
}

export function textOf(node: XmlNode | undefined): string {
  return node?.text.trim() ?? '';
}

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
