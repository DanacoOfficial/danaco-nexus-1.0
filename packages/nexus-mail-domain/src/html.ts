// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/html.ts
// Responsibility:   Implements html.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import createDOMPurify, { type WindowLike } from 'dompurify';

/**
 * Sanitisation of message HTML (ADR-0020). Runs wherever a DOM exists: the browser, the desktop
 * WebView, or jsdom on the server and in tests.
 */

export interface SanitizeOptions {
  /** Load remote images through the image proxy; otherwise they are blocked and counted. */
  allowRemote: boolean;
  /** Builds the proxy URL of a remote resource, for example `/api/image-proxy?url=...`. */
  proxy: (url: string) => string;
  /** Resolves `cid:` references of inline parts to download URLs. */
  inline?: (contentId: string) => string | undefined;
}

export interface SanitizedHtml {
  html: string;
  /** Remote resources left out (shows the "load images" bar when greater than zero). */
  blockedRemote: number;
  /** Tracking pixels removed regardless of the remote-content choice. */
  removedTrackers: number;
}

const FORBIDDEN_TAGS = [
  'script',
  'noscript',
  'form',
  'input',
  'button',
  'select',
  'option',
  'textarea',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'applet',
  'link',
  'meta',
  'base',
  'svg',
  'math',
  'template',
  'portal',
  'dialog',
  'audio',
  'video',
  'source',
  'track',
];
const FORBIDDEN_ATTRIBUTES = [
  'srcset',
  'action',
  'formaction',
  'ping',
  'autofocus',
  'contenteditable',
  'draggable',
];
const SAFE_URL = /^(?:https?:|mailto:|tel:|cid:|data:image\/(?:png|gif|jpe?g|webp);|#)/i;
/**
 * DOMPurify checks every attribute value against this pattern, so it must also accept plain values
 * (`width="600"`); it rejects every scheme except the safe ones. URL attributes are then held to the
 * stricter `SAFE_URL` in the hook below.
 */
const PURIFY_URI =
  /^(?:(?:https?|mailto|tel|cid):|data:image\/(?:png|gif|jpe?g|webp);|[^a-z]|[a-z+.-]+(?:[^a-z+.:-]|$))/i;
const REMOTE = /^https?:/i;
const CSS_URL = /url\(\s*(['"]?)(.*?)\1\s*\)/gi;
const BLOCKED_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/** Resolves CSS escapes of letters, digits, `-`, `(` (`\75 rl(` is `url(`); others stay escaped. */
function unescapeCssNames(css: string): string {
  return css.replace(/\\([0-9a-f]{1,6})[ \t\n\r\f]?|\\([g-z])/gi, (match, hex?: string, letter?: string) => {
    const code = hex === undefined ? undefined : Number.parseInt(hex, 16);
    const character = letter ?? (code !== undefined && code <= 0x10ffff ? String.fromCodePoint(code) : '');
    return /^[a-z0-9(-]$/i.test(character) ? character : match;
  });
}

function isTrackingPixel(element: Element): boolean {
  const width = element.getAttribute('width');
  const height = element.getAttribute('height');
  const style = (element.getAttribute('style') ?? '').replace(/\s/g, '').toLowerCase();
  const tiny = (value: string | null) => value !== null && /^[01](px)?$/i.test(value.trim());
  return (
    (tiny(width) && tiny(height)) ||
    /(^|;)(width:[01]px;?height:[01]px|height:[01]px;?width:[01]px)/.test(style) ||
    /display:none|visibility:hidden/.test(style)
  );
}

/**
 * Returns sanitised HTML safe to place in the sandboxed frame. `window` is the DOM to work in
 * (`globalThis` in browsers, a jsdom window elsewhere).
 */
export function sanitizeEmailHtml(html: string, window: WindowLike, options: SanitizeOptions): SanitizedHtml {
  const purify = createDOMPurify(window);
  let blockedRemote = 0;
  let removedTrackers = 0;

  const rewriteCss = (css: string): string =>
    unescapeCssNames(css)
      .replace(/@import[^;]*;?/gi, '')
      .replace(/(?:-webkit-)?image-set\s*\(/gi, () => {
        if (!options.allowRemote) blockedRemote += 1;
        return 'blocked(';
      })
      .replace(/expression\s*\(/gi, 'blocked(')
      .replace(CSS_URL, (_match, _quote: string, url: string) => {
        if (/^data:image\//i.test(url)) return `url('${url}')`;
        if (/^cid:/i.test(url)) {
          const resolved = options.inline?.(url.slice(4));
          return resolved ? `url('${resolved}')` : 'none';
        }
        if (REMOTE.test(url)) {
          if (options.allowRemote) return `url('${options.proxy(url)}')`;
          blockedRemote += 1;
        }
        return 'none';
      });

  purify.addHook('uponSanitizeElement', (node, data) => {
    if (data.tagName === 'style' && node.textContent) node.textContent = rewriteCss(node.textContent);
  });

  purify.addHook('afterSanitizeAttributes', (node) => {
    const element = node;
    for (const attribute of ['href', 'src', 'background', 'poster', 'xlink:href']) {
      const value = element.getAttribute(attribute);
      if (value !== null && !SAFE_URL.test(value.trim())) element.removeAttribute(attribute);
    }
    const style = element.getAttribute('style');
    if (style !== null) element.setAttribute('style', rewriteCss(style));
    const background = element.getAttribute('background');
    if (background !== null && REMOTE.test(background)) {
      if (options.allowRemote) element.setAttribute('background', options.proxy(background));
      else {
        element.removeAttribute('background');
        blockedRemote += 1;
      }
    }
    if (element.tagName === 'IMG') {
      const src = element.getAttribute('src') ?? '';
      if (isTrackingPixel(element) && (REMOTE.test(src) || src === '')) {
        // Removing the node inside the hook would make DOMPurify skip its next sibling;
        // it is marked here and removed once the tree is sanitised.
        element.setAttribute('data-nexus-tracker', 'true');
        removedTrackers += 1;
        return;
      }
      if (/^cid:/i.test(src)) {
        const resolved = options.inline?.(src.slice(4));
        if (resolved) element.setAttribute('src', resolved);
        else element.removeAttribute('src');
      } else if (REMOTE.test(src)) {
        if (options.allowRemote) element.setAttribute('src', options.proxy(src));
        else {
          element.setAttribute('data-nexus-blocked', 'true');
          element.setAttribute('src', BLOCKED_IMAGE);
          blockedRemote += 1;
        }
      }
    }
    if ((element.tagName === 'A' || element.tagName === 'AREA') && element.hasAttribute('href')) {
      element.setAttribute('target', '_blank');
      element.setAttribute('rel', 'noopener noreferrer');
    }
  });

  const body = purify.sanitize(html, {
    WHOLE_DOCUMENT: false,
    FORBID_TAGS: FORBIDDEN_TAGS,
    FORBID_ATTR: FORBIDDEN_ATTRIBUTES,
    ADD_TAGS: ['style'],
    ADD_ATTR: ['target', 'background', 'bgcolor', 'align', 'valign', 'cellpadding', 'cellspacing'],
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP: PURIFY_URI,
    FORCE_BODY: true,
    RETURN_DOM: true,
  }) as HTMLElement;
  purify.removeAllHooks();
  for (const tracker of body.querySelectorAll('[data-nexus-tracker]')) tracker.remove();
  return { html: body.innerHTML, blockedRemote, removedTrackers };
}

/**
 * The document placed in the sandboxed iframe's `srcdoc`: its own CSP forbids scripts and any
 * network access except images from the given origin (the image proxy).
 */
export function frameDocument(
  body: string,
  imageOrigin: string,
  colorScheme: 'light' | 'dark',
  /** A fixed script (the print dialog) allowed by its SHA-256 hash; no other script can run. */
  script?: { source: string; hash: string },
  /**
   * Nonce of the page that holds the frame as `srcdoc`: such a frame inherits the policy of the page, which allows
   * styles only with the nonce, so the base style carries it. Not needed for a frame served as a document of its own.
   */
  nonce?: string,
): string {
  const csp = [
    "default-src 'none'",
    ...(script ? [`script-src 'sha256-${script.hash}'`] : []),
    `img-src data: blob: ${imageOrigin}`,
    "style-src 'unsafe-inline'",
    'font-src data:',
    "form-action 'none'",
    "base-uri 'none'",
  ].join('; ');
  return (
    `<!doctype html><html><head><meta charset="utf-8">` +
    `<meta http-equiv="Content-Security-Policy" content="${csp}">` +
    `<meta name="color-scheme" content="${colorScheme}">` +
    `<meta name="referrer" content="no-referrer">` +
    `<style${nonce && /^[A-Za-z0-9+/=_-]+$/.test(nonce) ? ` nonce="${nonce}"` : ''}>html,body{margin:0;padding:0;overflow-wrap:anywhere}body{padding:16px;font:15px/1.5 Figtree,system-ui,sans-serif}img{max-width:100%;height:auto}</style>` +
    `</head><body>${body}${script ? `<script>${script.source}</script>` : ''}</body></html>`
  );
}

/** Sandbox flags of the message frame: no scripts, no same-origin access, no forms, links open outside. */
export const MESSAGE_FRAME_SANDBOX = 'allow-popups allow-popups-to-escape-sandbox';

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
