import { frameDocument, sanitizeEmailHtml } from '@nexus-mail/domain';
import { JSDOM } from 'jsdom';
import type { MailTokenExchange, OidcClient } from '@nexus-mail/bff';
import { NoMailboxError, SessionExpiredError, type SessionStore } from '@nexus-mail/bff';

export interface RenderContext {
  sessions: SessionStore;
  oidc: OidcClient;
  mailTokens: MailTokenExchange;
  jmapUrl: string;
  publicOrigin: string;
  sessionId: string | undefined;
  fetch?: typeof fetch;
}

interface BodyPart {
  partId: string | null;
  blobId: string | null;
  type: string;
  cid: string | null;
  name: string | null;
}

interface RenderedEmail {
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
  const response = await (context.fetch ?? fetch)(`${context.jmapUrl.replace(/\/+$/, '')}/jmap/`, {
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
            properties: ['bodyValues', 'htmlBody', 'textBody', 'attachments'],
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
  const inline = new Map(
    [...email.attachments, ...email.htmlBody]
      .filter((part) => part.cid && part.blobId)
      .map((part) => [
        String(part.cid).replace(/^<|>$/g, ''),
        `/jmap/download/${encodeURIComponent(accountId)}/${encodeURIComponent(String(part.blobId))}/${encodeURIComponent(part.name ?? 'inline')}?accept=${encodeURIComponent(part.type)}`,
      ]),
  );
  let body = '';
  let blockedRemote = 0;
  if (htmlPart?.partId && email.bodyValues[htmlPart.partId]) {
    const { window } = new JSDOM('');
    const result = sanitizeEmailHtml(email.bodyValues[htmlPart.partId]?.value ?? '', window, {
      allowRemote: remote,
      proxy: (url) => `/api/image-proxy?url=${encodeURIComponent(url)}`,
      inline: (cid) => inline.get(cid),
    });
    window.close();
    body = result.html;
    blockedRemote = result.blockedRemote;
  } else if (textPart?.partId) {
    body = textToHtml(email.bodyValues[textPart.partId]?.value ?? '');
  }
  const csp = [
    "default-src 'none'",
    `img-src data: blob: ${context.publicOrigin}`,
    "style-src 'unsafe-inline'",
    'font-src data:',
    "form-action 'none'",
    "base-uri 'none'",
    "frame-ancestors 'self'",
    'sandbox allow-popups allow-popups-to-escape-sandbox',
  ].join('; ');
  return new Response(frameDocument(body, context.publicOrigin, theme), {
    status: 200,
    headers: { ...HEADERS(csp), 'x-nexus-blocked-remote': String(blockedRemote) },
  });
}
