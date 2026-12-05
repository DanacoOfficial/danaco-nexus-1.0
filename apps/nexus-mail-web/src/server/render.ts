// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/render.ts
// Responsibility:   Implements render.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createHash } from 'node:crypto';
import { frameDocument, sanitizeEmailHtml } from '@nexus-mail/domain';
import { JSDOM } from 'jsdom';
import type { MailTokenExchange, OidcClient } from '@nexus-mail/bff';
import { NoMailboxError, SessionExpiredError, type SessionStore } from '@nexus-mail/bff';
import { MAX_IMAGE_BYTES } from './image-proxy';
import { signedImageLink } from './signed-image';

export interface RenderContext {
  sessions: SessionStore;
  oidc: OidcClient;
  mailTokens: MailTokenExchange;
  jmapUrl: string;
  publicOrigin: string;
  sessionId: string | undefined;
  /** Key that signs image links of the sandboxed frame (`signed-image`); unsigned links without it. */
  linkKey?: Buffer;
  fetch?: typeof fetch;
}

interface BodyPart {
  partId: string | null;
  blobId: string | null;
  type: string;
  cid: string | null;
  name: string | null;
}

interface Person {
  name: string | null;
  email: string;
}

/** The only script of the print page: opens the print dialog once the page has loaded. */
const PRINT_SOURCE = "window.addEventListener('load',function(){window.print()})";
const PRINT_SCRIPT = {
  source: PRINT_SOURCE,
  hash: createHash('sha256').update(PRINT_SOURCE).digest('base64'),
};

interface RenderedEmail {
  from?: Person[] | null;
  to?: Person[] | null;
  cc?: Person[] | null;
  subject?: string | null;
  receivedAt?: string;
  bodyValues: Record<string, { value: string }>;
  htmlBody: BodyPart[];
  textBody: BodyPart[];
  attachments: BodyPart[];
}

const HEADERS = (csp: string) => ({
  'content-type': 'text/html; charset=utf-8',
  'content-security-policy': csp,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cache-control': 'private, no-store',
});

function escapeText(text: string): string {
  return text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

const contentId = (cid: string) => cid.replace(/^<|>$/g, '');

/**
 * Inline images (`cid:`) referenced by the HTML, embedded as `data:` URIs: the sandboxed frame sends
 * no session cookie, so it could not download them itself. Together they stay under the image limit.
 */
async function inlineImages(
  email: RenderedEmail,
  html: string,
  download: (part: BodyPart) => Promise<Response>,
): Promise<Map<string, string>> {
  const embedded = new Map<string, string>();
  const referenced = html.toLowerCase();
  let total = 0;
  for (const part of [...email.attachments, ...email.htmlBody]) {
    if (!part.cid || !part.blobId || !/^image\//i.test(part.type)) continue;
    const cid = contentId(part.cid);
    if (embedded.has(cid) || !referenced.includes(`cid:${cid.toLowerCase()}`)) continue;
    const response = await download(part);
    if (!response.ok) continue;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (total + bytes.length > MAX_IMAGE_BYTES) continue;
    total += bytes.length;
    embedded.set(cid, `data:${part.type};base64,${bytes.toString('base64')}`);
  }
  return embedded;
}

const people = (list: Person[] | null | undefined) =>
  escapeText(
    (list ?? [])
      .map((person) => (person.name ? `${person.name} <${person.email}>` : person.email))
      .join(', '),
  );

export interface PrintLabels {
  from: string;
  to: string;
  cc: string;
  date: string;
}

export const PRINT_LABELS: Record<'pl' | 'en', PrintLabels> = {
  pl: { from: 'Od', to: 'Do', cc: 'DW', date: 'Data' },
  en: { from: 'From', to: 'To', cc: 'Cc', date: 'Date' },
};

/** Sender, recipients, date and subject above a printed message. */
function printHeader(email: RenderedEmail, labels: PrintLabels): string {
  const line = (label: string, value: string) => `<div><b>${label}:</b> ${value}</div>`;
  return (
    `<div style="border-bottom:1px solid #999;margin-bottom:12px;padding-bottom:8px">` +
    `<h1 style="font-size:20px;margin:0 0 8px">${escapeText(email.subject ?? '')}</h1>` +
    line(labels.from, people(email.from)) +
    line(labels.to, people(email.to)) +
    (email.cc?.length ? line(labels.cc, people(email.cc)) : '') +
    line(labels.date, escapeText(email.receivedAt ?? '')) +
    `</div>`
  );
}

/** Plain-text bodies keep their line breaks and turn bare URLs into links. */
export function textToHtml(text: string): string {
  const linked = escapeText(text).replace(/\bhttps?:\/\/[^\s<]+/g, (url) => `<a href="${url}">${url}</a>`);
  return `<div style="white-space:pre-wrap">${linked}</div>`;
}

/**
 * Serves one message body as an isolated document for the reader's sandboxed frame (ADR-0020):
 * fetched with the session's token, sanitised on the server, delivered with a CSP that forbids
 * scripts and allows images only from this origin (the image proxy).
 */
export async function renderEmail(
  accountId: string,
  emailId: string,
  remote: boolean,
  theme: 'light' | 'dark',
  context: RenderContext,
  print: PrintLabels | false = false,
): Promise<Response> {
  if (!context.sessionId) return new Response('Sign-in required', { status: 401 });
  let token: string;
  try {
    ({ token } = await context.sessions.mailToken(context.sessionId, context.oidc, context.mailTokens));
  } catch (error) {
    if (error instanceof SessionExpiredError || error instanceof NoMailboxError)
      return new Response('Sign-in required', { status: 401 });
    throw error;
  }
  const fetchImpl = context.fetch ?? fetch;
  const jmapBase = context.jmapUrl.replace(/\/+$/, '');
  const response = await fetchImpl(`${jmapBase}/jmap/`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'],
      methodCalls: [
        [
          'Email/get',
          {
            accountId,
            ids: [emailId],
            properties: print
              ? [
                  'bodyValues',
                  'htmlBody',
                  'textBody',
                  'attachments',
                  'from',
                  'to',
                  'cc',
                  'subject',
                  'receivedAt',
                ]
              : ['bodyValues', 'htmlBody', 'textBody', 'attachments'],
            fetchHTMLBodyValues: true,
            fetchTextBodyValues: true,
            maxBodyValueBytes: 2_097_152,
          },
          'r',
        ],
      ],
    }),
  });
  if (!response.ok) return new Response('Message unavailable', { status: 502 });
  const payload = (await response.json()) as {
    methodResponses: [string, { list?: RenderedEmail[] }, string][];
  };
  const email = payload.methodResponses[0]?.[1].list?.[0];
  if (!email) return new Response('Message not found', { status: 404 });

  const htmlPart = email.htmlBody.find((part) => part.type === 'text/html');
  const textPart = email.textBody.find((part) => part.type === 'text/plain');
  // The same file at two addresses: on the mail server (`/jmap/…`, which this server calls) and behind the proxy of the
  // webmail (`/bff/jmap/…`, which the browser calls).
  const downloadPath = (part: BodyPart, prefix: string) =>
    `${prefix}/jmap/download/${encodeURIComponent(accountId)}/${encodeURIComponent(String(part.blobId))}/${encodeURIComponent(part.name ?? 'inline')}?accept=${encodeURIComponent(part.type)}`;
  const inline = new Map(
    [...email.attachments, ...email.htmlBody]
      .filter((part) => part.cid && part.blobId)
      .map((part) => [contentId(String(part.cid)), downloadPath(part, '/bff')]),
  );
  let body = '';
  let blockedRemote = 0;
  if (htmlPart?.partId && email.bodyValues[htmlPart.partId]) {
    const source = email.bodyValues[htmlPart.partId]?.value ?? '';
    const embedded = await inlineImages(email, source, (part) =>
      fetchImpl(`${jmapBase}${downloadPath(part, '')}`, { headers: { authorization: `Bearer ${token}` } }),
    );
    const { linkKey } = context;
    const { window } = new JSDOM('');
    const result = sanitizeEmailHtml(source, window, {
      allowRemote: remote,
      proxy: (url) =>
        linkKey ? signedImageLink(linkKey, url) : `/api/image-proxy?url=${encodeURIComponent(url)}`,
      inline: (cid) => embedded.get(cid) ?? inline.get(cid),
    });
    window.close();
    body = result.html;
    blockedRemote = result.blockedRemote;
  } else if (textPart?.partId) {
    body = textToHtml(email.bodyValues[textPart.partId]?.value ?? '');
  }
  if (print) body = `${printHeader(email, print)}${body}`;
  const csp = [
    "default-src 'none'",
    ...(print ? [`script-src 'sha256-${PRINT_SCRIPT.hash}'`] : []),
    `img-src data: blob: ${context.publicOrigin}`,
    "style-src 'unsafe-inline'",
    'font-src data:',
    "form-action 'none'",
    "base-uri 'none'",
    print ? "frame-ancestors 'none'" : "frame-ancestors 'self'",
    ...(print ? [] : ['sandbox allow-popups allow-popups-to-escape-sandbox']),
  ].join('; ');
  return new Response(frameDocument(body, context.publicOrigin, theme, print ? PRINT_SCRIPT : undefined), {
    status: 200,
    headers: { ...HEADERS(csp), 'x-nexus-blocked-remote': String(blockedRemote) },
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
