// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/reports/xml.ts
// Responsibility:   Implements xml.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Malformed or unacceptable report content; the message never carries the content itself. */
export class ReportParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReportParseError';
  }
}

export interface XmlElement {
  name: string;
  text: string;
  children: XmlElement[];
}

const MAX_DEPTH = 32;
const MAX_ELEMENTS = 500_000;
const NAME = /^[A-Za-z_][\w.:-]*$/;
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

/** Index of the `>` that closes the tag opened at `open`, skipping quoted attribute values. */
function tagEnd(source: string, open: number): number {
  let quote = '';
  for (let index = open + 1; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '>') return index;
  }
  throw new ReportParseError('XML tag is not closed');
}

function skipTo(source: string, marker: string, from: number): number {
  const end = source.indexOf(marker, from);
  if (end === -1) throw new ReportParseError('XML section is not closed');
  return end + marker.length;
}

/**
 * Strict parser for the flat documents of DMARC aggregate reports. Document type declarations are
 * refused and entities other than the predefined and numeric ones are left as written, so no entity
 * expansion or external resource can occur; depth and size are capped. Attributes are validated, not kept.
 */
export function parseXml(source: string): XmlElement {
  const root: XmlElement = { name: '#document', text: '', children: [] };
  const stack: XmlElement[] = [root];
  let position = 0;
  let elements = 0;
  while (position < source.length) {
    const open = source.indexOf('<', position);
    const top = stack[stack.length - 1] as XmlElement;
    if (open === -1) {
      top.text += decode(source.slice(position));
      break;
    }
    if (open > position) top.text += decode(source.slice(position, open));
    if (source.startsWith('<!--', open)) {
      position = skipTo(source, '-->', open + 4);
    } else if (source.startsWith('<![CDATA[', open)) {
      const end = source.indexOf(']]>', open + 9);
      if (end === -1) throw new ReportParseError('XML section is not closed');
      top.text += source.slice(open + 9, end);
      position = end + 3;
    } else if (source.startsWith('<?', open)) {
      position = skipTo(source, '?>', open + 2);
    } else if (source.startsWith('<!', open)) {
      throw new ReportParseError('XML declarations are not accepted');
    } else {
      const close = tagEnd(source, open);
      const tag = source.slice(open + 1, close).trim();
      if (tag.startsWith('/')) {
        const name = tag.slice(1).trim();
        if (stack.length <= 1 || top.name !== name) throw new ReportParseError('XML elements do not nest');
        stack.pop();
      } else {
        const selfClosing = tag.endsWith('/');
        const name = /^[^\s/]+/.exec(tag)?.[0] ?? '';
        if (!NAME.test(name)) throw new ReportParseError('XML element name is invalid');
        elements += 1;
        if (elements > MAX_ELEMENTS) throw new ReportParseError('XML document has too many elements');
        const element: XmlElement = { name, text: '', children: [] };
        top.children.push(element);
        if (!selfClosing) {
          stack.push(element);
          if (stack.length > MAX_DEPTH + 1) throw new ReportParseError('XML document is nested too deeply');
        }
      }
      position = close + 1;
    }
  }
  if (stack.length !== 1) throw new ReportParseError('XML element is not closed');
  const [document] = root.children;
  if (root.children.length !== 1 || !document) throw new ReportParseError('XML document has no single root');
  return document;
}

/** Child elements called `name`, case-insensitively (reporters differ in capitalization). */
export function childrenNamed(element: XmlElement, name: string): XmlElement[] {
  const wanted = name.toLowerCase();
  return element.children.filter((child) => child.name.toLowerCase() === wanted);
}

/** Trimmed text of the element at the path of child names, or null when it is missing or empty. */
export function textAt(element: XmlElement, ...path: string[]): string | null {
  let current: XmlElement | undefined = element;
  for (const name of path) current = current ? childrenNamed(current, name)[0] : undefined;
  const value = current?.text.trim();
  return value ? value : null;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
