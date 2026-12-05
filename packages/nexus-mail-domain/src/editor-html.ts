// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/editor-html.ts
// Responsibility:   Implements editor-html.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import createDOMPurify, { type WindowLike } from 'dompurify';
import { escapeHtml } from './bodies.js';

/**
 * HTML of a message being written. The editor produces its own markup, but pasted content, templates
 * and quoted messages pass through here as well, so everything that leaves the composer is cleaned
 * the same way: only formatting a mail client can show, no scripts, forms or remote resources.
 */

const ALLOWED_TAGS = [
  'a',
  'b',
  'blockquote',
  'br',
  'code',
  'col',
  'colgroup',
  'div',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'hr',
  'i',
  'img',
  'li',
  'ol',
  'p',
  'pre',
  's',
  'span',
  'strike',
  'strong',
  'sub',
  'sup',
  'table',
  'tbody',
  'td',
  'tfoot',
  'th',
  'thead',
  'tr',
  'u',
  'ul',
];
const ALLOWED_ATTRIBUTES = [
  'alt',
  'class',
  'colspan',
  'height',
  'href',
  'rowspan',
  'src',
  'style',
  'title',
  'width',
];
const ALLOWED_URI =
  /^(?:(?:https?|mailto|tel|cid):|data:image\/(?:png|gif|jpe?g|webp);base64,|[^a-z]|[a-z+.-]+(?:[^a-z+.:-]|$))/i;
const SAFE_LINK = /^(?:https?:|mailto:|tel:|#)/i;
const SAFE_SOURCE = /^(?:cid:|data:image\/(?:png|gif|jpe?g|webp);base64,)/i;
const SAFE_STYLES = new Set([
  'background-color',
  'color',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'line-height',
  'margin',
  'padding',
  'text-align',
  'text-decoration',
  'border',
  'border-collapse',
  'border-color',
  'border-style',
  'border-width',
  'vertical-align',
]);
const FORBIDDEN_VALUE = /url\s*\(|expression\s*\(|javascript:|@import|\\|<|>/i;

/** Keeps only the style declarations that cannot load anything or hide content. */
export function safeStyle(style: string): string {
  return style
    .split(';')
    .map((declaration) => declaration.trim())
    .filter((declaration) => {
      const colon = declaration.indexOf(':');
      if (colon < 1) return false;
      const property = declaration.slice(0, colon).trim().toLowerCase();
      return SAFE_STYLES.has(property) && !FORBIDDEN_VALUE.test(declaration.slice(colon + 1));
    })
    .join('; ');
}

export function sanitizeOutgoingHtml(html: string, window: WindowLike): string {
  const purify = createDOMPurify(window);
  purify.addHook('afterSanitizeAttributes', (node) => {
    const element = node;
    const href = element.getAttribute('href');
    if (href !== null && !SAFE_LINK.test(href.trim())) element.removeAttribute('href');
    const source = element.getAttribute('src');
    if (source !== null && !SAFE_SOURCE.test(source.trim())) element.removeAttribute('src');
    const style = element.getAttribute('style');
    if (style !== null) {
      const cleaned = safeStyle(style);
      if (cleaned === '') element.removeAttribute('style');
      else element.setAttribute('style', cleaned);
    }
    if (element.tagName === 'A' && element.hasAttribute('href')) {
      element.setAttribute('target', '_blank');
      element.setAttribute('rel', 'noopener noreferrer');
    }
  });
  const result = purify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: [...ALLOWED_ATTRIBUTES, 'target', 'rel'],
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP: ALLOWED_URI,
  });
  purify.removeAllHooks();
  return result;
}

/** The part of the DOM the converters use; `window` of a browser or of jsdom satisfies it. */
export interface DomWindow extends WindowLike {
  DOMParser: typeof DOMParser;
  atob: (data: string) => string;
}

const BLOCKS = new Set([
  'P',
  'DIV',
  'LI',
  'TR',
  'H1',
  'H2',
  'H3',
  'H4',
  'BLOCKQUOTE',
  'PRE',
  'TABLE',
  'UL',
  'OL',
  'HR',
]);

/**
 * Plain-text alternative of an HTML message (sent as `text/plain` next to the HTML): line breaks at
 * blocks, bullets for lists, quoted blocks marked with `>`, links as `text (address)`.
 */
export function htmlToText(html: string, window: DomWindow): string {
  const document = new window.DOMParser().parseFromString(html, 'text/html');
  const walk = (node: Node, marker = ''): string => {
    if (node.nodeType === 3) return (node.textContent ?? '').replace(/\s+/g, ' ');
    if (node.nodeType !== 1) return '';
    const element = node as Element;
    const tag = element.tagName;
    if (tag === 'BR') return '\n';
    if (tag === 'HR') return '\n--------\n';
    if (tag === 'IMG') return element.getAttribute('alt') ?? '';
    let inner = '';
    let counter = 0;
    for (const child of element.childNodes) {
      if (child.nodeName === 'LI') counter += 1;
      inner += walk(child, child.nodeName === 'LI' ? (tag === 'OL' ? `${String(counter)}. ` : '- ') : '');
    }
    if (tag === 'A') {
      const href = element.getAttribute('href') ?? '';
      const label = inner.trim();
      return href !== '' && label !== href && !href.startsWith('#') ? `${label} (${href})` : label;
    }
    if (tag === 'TD' || tag === 'TH') return `${inner.trim()}\t`;
    if (!BLOCKS.has(tag)) return inner;
    const body = inner.replace(/^\n+|\n+$/g, '');
    let text = body;
    if (tag === 'LI') text = `${marker}${body.trim()}`;
    else if (tag === 'BLOCKQUOTE')
      text = body
        .split('\n')
        .map((line) => `> ${line}`.trimEnd())
        .join('\n');
    return `\n${text}\n${tag === 'P' || tag === 'BLOCKQUOTE' ? '\n' : ''}`;
  };
  return walk(document.body)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface InlineImage {
  cid: string;
  type: string;
  name: string;
  bytes: Uint8Array;
}

const DATA_IMAGE = /^data:(image\/(?:png|gif|jpe?g|webp));base64,([A-Za-z0-9+/=\s]+)$/i;
const EXTENSION: Record<string, string> = {
  'image/png': 'png',
  'image/gif': 'gif',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};

/**
 * Pictures pasted or inserted into the editor are `data:` URLs while writing. Before sending they
 * become attachments of the message: the HTML refers to each as `cid:<id>`, so mail programs show
 * them in place and no recipient fetches anything.
 */
export function extractInlineImages(
  html: string,
  window: DomWindow,
  newCid: () => string,
): { html: string; images: InlineImage[] } {
  const document = new window.DOMParser().parseFromString(html, 'text/html');
  const images: InlineImage[] = [];
  for (const image of document.body.querySelectorAll('img')) {
    const match = DATA_IMAGE.exec((image.getAttribute('src') ?? '').trim());
    if (!match?.[1] || !match[2]) continue;
    const type = match[1].toLowerCase();
    const binary = window.atob(match[2].replace(/\s/g, ''));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const cid = newCid();
    images.push({ cid, type, bytes, name: `image-${String(images.length + 1)}.${EXTENSION[type] ?? 'img'}` });
    image.setAttribute('src', `cid:${cid}`);
  }
  return { html: document.body.innerHTML, images };
}

/** Marks the block that holds the signature, so changing the sender replaces it instead of adding another. */
export const SIGNATURE_CLASS = 'nm-signature';

/** A message quoted in a reply: the attribution line, then the original in a block quote. */
export function quotedReplyHtml(attribution: string, originalHtml: string): string {
  return `<p>${escapeHtml(attribution)}</p><blockquote>${originalHtml}</blockquote>`;
}

/** The HTML document sent as `text/html`: the sanitised content with a base font, so mail programs agree. */
export function wrapOutgoingHtml(content: string): string {
  return `<div style="font-family: Arial, Helvetica, sans-serif; font-size: 14px">${content}</div>`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
