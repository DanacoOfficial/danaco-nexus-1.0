import { describe, expect, it } from 'vitest';
import { find, findAll, parseXml, textOf } from './xml.js';

describe('parseXml text and attributes', () => {
  it('keeps an entity it does not know and a character reference out of range as written', () => {
    const root = parseXml('<a>&nbsp; &amp; &#0; &#x110000; &#65;</a>');
    expect(textOf(find(root, 'a'))).toBe('&nbsp; & &#0; &#x110000; A');
  });

  it('reads attributes in single quotes and drops namespace declarations and prefixes', () => {
    const root = parseXml("<a xmlns:t='urn:x' t:id='7' plain=\"two words\"/>");
    expect(find(root, 'a')?.attributes).toEqual({ id: '7', plain: 'two words' });
  });

  it('keeps text that follows the last tag on the document node', () => {
    const root = parseXml('<a>inside</a>after &amp; done');
    expect(textOf(find(root, 'a'))).toBe('inside');
    expect(root.text).toBe('after & done');
  });

  it('finds descendants by local name whatever their prefix', () => {
    const root = parseXml('<s:Envelope><s:Body><m:Item>1</m:Item><m:Item>2</m:Item></s:Body></s:Envelope>');
    expect(findAll(root, 'Item').map(textOf)).toEqual(['1', '2']);
    expect(find(root, 'Missing')).toBeUndefined();
    expect(textOf(find(parseXml('<r><a><b/></a><c><d>deep</d></c></r>'), 'd'))).toBe('deep');
    expect(find(undefined, 'Item')).toBeUndefined();
    expect(findAll(undefined, 'Item')).toEqual([]);
  });
});
