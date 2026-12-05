// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/editor-html.test.ts
// Responsibility:   Implements editor-html.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { escapeHtml, messageHtml, messageText, textToHtml } from './bodies.js';
import {
  type DomWindow,
  extractInlineImages,
  htmlToText,
  quotedReplyHtml,
  safeStyle,
  sanitizeOutgoingHtml,
  wrapOutgoingHtml,
} from './editor-html.js';
import { applyTemplateHtml, applyTemplateText } from './templates.js';

const { window } = new JSDOM('');
const dom = window as unknown as DomWindow;
const PIXEL = 'data:image/png;base64,iVBORw0KGgo=';

describe('outgoing HTML', () => {
  it('keeps formatting and drops scripts, forms, handlers and remote pictures', () => {
    const html = sanitizeOutgoingHtml(
      '<p onclick="x()" style="color:red;background:url(http://t/x);position:fixed">Tekst <b>ważny</b></p>' +
        '<script>alert(1)</script><form><input name="a"></form>' +
        '<img src="https://tracker.example/p.gif"><img src="cid:abc"><img src="data:image/png;base64,AAAA">' +
        '<a href="javascript:alert(1)">zły</a><a href="https://example.com">dobry</a>',
      window,
    );
    expect(html).toContain('<b>ważny</b>');
    expect(html).toContain('style="color:red"');
    expect(html).not.toMatch(/script|onclick|form|input|tracker|position|url\(|javascript/);
    expect(html).toContain('src="cid:abc"');
    expect(html).toContain('src="data:image/png;base64,AAAA"');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('keeps only harmless style declarations', () => {
    expect(safeStyle('color:red; font-size: 12px; position:absolute; background-color: expression(x)')).toBe(
      'color:red; font-size: 12px',
    );
    expect(safeStyle('nonsense; ;')).toBe('');
  });

  it('turns HTML into the plain-text alternative', () => {
    const text = htmlToText(
      '<p>Dzień dobry,</p><p>Zobacz <a href="https://example.com/a">stronę</a> i <a href="#x">kotwicę</a>.</p>' +
        '<ul><li>jeden</li><li>dwa</li></ul><ol><li>pierwszy</li></ol><blockquote><p>cytat</p></blockquote>' +
        '<table><tr><td>a</td><td>b</td></tr></table><p>linia<br>druga</p><hr><img alt="logo" src="cid:x">',
      dom,
    );
    expect(text).toContain('Dzień dobry,');
    expect(text).toContain('stronę (https://example.com/a)');
    expect(text).toContain('kotwicę.');
    expect(text).toContain('- jeden');
    expect(text).toContain('1. pierwszy');
    expect(text).toContain('> cytat');
    expect(text).toContain('linia\ndruga');
    expect(text).toContain('logo');
    expect(text).not.toMatch(/\n{3,}/);
  });

  it('moves pasted pictures out of the HTML into attachments referred to by cid', () => {
    let counter = 0;
    const result = extractInlineImages(
      `<p>Obraz:</p><img src="${PIXEL}"><img src="cid:old"><img src="${PIXEL}">`,
      dom,
      () => `c${String(++counter)}@x`,
    );
    expect(result.html).toContain('src="cid:c1@x"');
    expect(result.html).toContain('src="cid:c2@x"');
    expect(result.html).toContain('src="cid:old"');
    expect(result.images.map((image) => [image.cid, image.type, image.name])).toEqual([
      ['c1@x', 'image/png', 'image-1.png'],
      ['c2@x', 'image/png', 'image-2.png'],
    ]);
    expect(result.images[0]?.bytes.length).toBeGreaterThan(0);
  });

  it('quotes the original and wraps the document', () => {
    expect(quotedReplyHtml('Anna <a@x.pl>:', '<p>Cześć</p>')).toBe(
      '<p>Anna &#60;a@x.pl&#62;:</p><blockquote><p>Cześć</p></blockquote>',
    );
    expect(wrapOutgoingHtml('<p>x</p>')).toContain('<div style="font-family');
  });
});

describe('message bodies', () => {
  const email = {
    textBody: [{ partId: 't', type: 'text/plain' }],
    htmlBody: [
      { partId: 'h', type: 'text/html' },
      { partId: 'i', type: 'image/png' },
    ],
    bodyValues: { t: { value: 'zwykły' }, h: { value: '<p>html</p>' } },
    preview: 'podgląd',
  } as never;

  it('reads text and HTML, and falls back to the preview', () => {
    expect(messageText(email)).toBe('zwykły');
    expect(messageHtml(email)).toBe('<p>html</p>');
    const bare = { textBody: [], htmlBody: [], bodyValues: {}, preview: 'podgląd' } as never;
    expect(messageText(bare)).toBe('podgląd');
    expect(messageHtml(bare)).toBeNull();
  });

  it('escapes text and makes paragraphs of blank lines', () => {
    expect(escapeHtml('<a href="x">&</a>')).not.toMatch(/[<>"]/);
    expect(textToHtml('jeden\ndwa\r\n\r\ntrzy <b>')).toBe('<p>jeden<br>dwa</p><p>trzy &#60;b&#62;</p>');
  });
});

describe('templates', () => {
  const values = { name: 'Jan', date: '11.10.2026' };

  it('fills known variables and leaves unknown ones as typed', () => {
    expect(applyTemplateText('Cześć {{ name }}, {{date}} {{nieznana}}', values)).toBe(
      'Cześć Jan, 11.10.2026 {{nieznana}}',
    );
  });

  it('escapes values inserted into HTML', () => {
    expect(applyTemplateHtml('<p>{{name}}</p>', { name: '<script>' })).toBe('<p>&#60;script&#62;</p>');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
