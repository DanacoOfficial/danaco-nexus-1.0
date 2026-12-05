// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/xml.test.ts
// Responsibility:   Implements xml.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { child, children, escapeXml, find, findAll, parseXml, textOf } from './xml.js';

describe('parseXml', () => {
  it('drops namespace prefixes and keeps attributes, text and nesting', () => {
    const root = parseXml(
      `<?xml version="1.0"?><soap:Envelope xmlns:soap="http://x" xmlns:t="http://t"><soap:Body>
         <m:Item Id="a&amp;b" t:Key='k'><t:Name>Zażółć &lt;gęślą&gt;</t:Name><t:Empty/><![CDATA[<raw>]]><!-- ignored --></m:Item>
       </soap:Body></soap:Envelope>`,
    );
    const item = find(root, 'Item');
    expect(item?.attributes).toEqual({ Id: 'a&b', Key: 'k' });
    expect(textOf(child(item, 'Name'))).toBe('Zażółć <gęślą>');
    expect(child(item, 'Empty')?.children).toEqual([]);
    expect(item?.text).toContain('<raw>');
    expect(findAll(root, 'Name')).toHaveLength(1);
    expect(children(item, 'Name')).toHaveLength(1);
  });

  it('decodes numeric entities and leaves unknown ones', () => {
    const root = parseXml('<a>&#65;&#x42;&unknown;&#0;</a>');
    expect(textOf(child(root, 'a'))).toBe('AB&unknown;&#0;');
  });

  it.each([
    '<a>',
    '<a></b>',
    '</a>',
    '<a b="1"',
    '<!-- open',
    '<![CDATA[ open',
    '<? open',
    '<1a/>',
    '<!DOCTYPE a><a/>',
    '<!ENTITY x "y"><a/>',
  ])('rejects malformed or dangerous input %s', (source) => {
    expect(() => parseXml(source)).toThrow('malformed XML');
  });

  it('caps depth and element count', () => {
    expect(() => parseXml('<a>'.repeat(60) + '</a>'.repeat(60))).toThrow('malformed XML');
    expect(() => parseXml(`<r>${'<a/>'.repeat(200_001)}</r>`)).toThrow('malformed XML');
  });

  it('returns empty results for missing nodes', () => {
    expect(child(undefined, 'x')).toBeUndefined();
    expect(children(undefined, 'x')).toEqual([]);
    expect(find(undefined, 'x')).toBeUndefined();
    expect(findAll(undefined, 'x')).toEqual([]);
    expect(textOf(undefined)).toBe('');
  });
});

describe('escapeXml', () => {
  it('escapes the five predefined characters', () => {
    expect(escapeXml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
