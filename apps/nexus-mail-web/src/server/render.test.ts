// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/render.test.ts
// Responsibility:   Implements render.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { JSDOM } from 'jsdom';
import { afterEach, describe, expect, it } from 'vitest';
import { SESSION_COOKIE } from '@nexus-mail/bff';
import { imageProxy, render } from './handlers';
import { type MailTokenExchange, NoMailboxError, type OidcClient } from '@nexus-mail/bff';
import { MAX_IMAGE_BYTES } from './image-proxy';
import { PRINT_LABELS, renderEmail, textToHtml } from './render';
import { useRuntime } from './runtime';
import { IMAGE_LINK_SECONDS, signedImageLink, validImageLink } from './signed-image';
import { type KeyValue, SessionStore } from '@nexus-mail/bff';

const PUBLIC = 'https://mail.example.com';

class MemoryKv implements KeyValue {
  readonly data = new Map<string, string>();
  get(key: string) {
    return Promise.resolve(this.data.get(key) ?? null);
  }
  set(key: string, value: string) {
    this.data.set(key, value);
    return Promise.resolve('OK');
  }
  del(key: string) {
    this.data.delete(key);
    return Promise.resolve(1);
  }
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

async function setup(
  email: Record<string, unknown> | null,
  status = 200,
  download: Blob | null = new Blob([PNG]),
) {
  const key = randomBytes(32);
  const sessions = new SessionStore(new MemoryKv(), key, 3600);
  const sessionId = await sessions.create({
    subject: 'u',
    email: 'jan@example.com',
    name: 'Jan',
    idToken: 'id',
    refreshToken: null,
    access: { mail: { token: 'at', expiresAt: Date.now() + 300_000 } },
    mailbox: 'jan@example.com',
    createdAt: Date.now(),
  });
  const requests: { url: string; body: unknown; authorization: string | null }[] = [];
  const fetchImpl = ((input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({
      url: String(input),
      body: init?.body ? (JSON.parse(String(init.body)) as unknown) : null,
      authorization: new Headers(init?.headers).get('authorization'),
    });
    if (String(input).includes('/jmap/download/'))
      return Promise.resolve(download ? new Response(download) : new Response(null, { status: 404 }));
    return Promise.resolve(
      status === 200
        ? Response.json({
            methodResponses: [['Email/get', { list: email ? [email] : [] }, 'r']],
            sessionState: 's',
          })
        : new Response(null, { status }),
    );
  }) as typeof fetch;
  const context = {
    sessions,
    oidc: {} as OidcClient,
    mailTokens: (() => Promise.reject(new NoMailboxError())) as MailTokenExchange,
    jmapUrl: 'http://127.0.0.1:12080',
    publicOrigin: PUBLIC,
    sessionId,
    fetch: fetchImpl,
  };
  return { context, requests, sessions, key, sessionId };
}

const htmlEmail = {
  bodyValues: {
    h: {
      value:
        '<p onclick="x()">Hej <img src="https://cdn.example.com/a.png"><img src="cid:logo"></p><script>alert(1)</script>',
    },
  },
  htmlBody: [{ partId: 'h', blobId: 'b-h', type: 'text/html', cid: null, name: null }],
  textBody: [{ partId: 'h', blobId: 'b-h', type: 'text/html', cid: null, name: null }],
  attachments: [{ partId: '3', blobId: 'b-logo', type: 'image/png', cid: '<logo>', name: 'logo.png' }],
};

afterEach(() => {
  useRuntime(null);
});

describe('message rendering', () => {
  it('serves a sanitised, isolated document with its own CSP', async () => {
    const { context, requests } = await setup(htmlEmail);
    const response = await renderEmail('a1', 'e1', false, 'dark', context);
    expect(response.status).toBe(200);
    expect(requests[0]).toMatchObject({ url: 'http://127.0.0.1:12080/jmap/', authorization: 'Bearer at' });
    const csp = response.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain('sandbox allow-popups');
    expect(csp).not.toContain('script-src');
    expect(response.headers.get('x-nexus-blocked-remote')).toBe('1');
    const document = new JSDOM(await response.text()).window.document;
    expect(document.querySelector('script')).toBeNull();
    expect(document.querySelector('p')?.hasAttribute('onclick')).toBe(false);
    const images = document.querySelectorAll('img');
    expect(images[0]?.getAttribute('data-nexus-blocked')).toBe('true');
    // The sandboxed frame sends no session cookie, so inline images arrive embedded.
    expect(images[1]?.getAttribute('src')).toBe(`data:image/png;base64,${PNG.toString('base64')}`);
    expect(requests[1]).toMatchObject({
      url: 'http://127.0.0.1:12080/jmap/download/a1/b-logo/logo.png?accept=image%2Fpng',
      authorization: 'Bearer at',
    });
    expect(document.querySelector('meta[name="color-scheme"]')?.getAttribute('content')).toBe('dark');
  });

  it('loads remote images through the proxy when the user allows it', async () => {
    const { context } = await setup(htmlEmail);
    const response = await renderEmail('a1', 'e1', true, 'light', context);
    expect(await response.text()).toContain('/api/image-proxy?url=https%3A%2F%2Fcdn.example.com%2Fa.png');
    expect(response.headers.get('x-nexus-blocked-remote')).toBe('0');
  });

  it('signs proxied image links when it has the link key', async () => {
    const { context, key } = await setup(htmlEmail);
    const text = await (await renderEmail('a1', 'e1', true, 'light', { ...context, linkKey: key })).text();
    const src = new JSDOM(text).window.document.querySelector('img')?.getAttribute('src') ?? '';
    const query = new URL(src, PUBLIC).searchParams;
    expect(query.get('url')).toBe('https://cdn.example.com/a.png');
    expect(validImageLink(key, query)).toBe(true);
  });

  it('keeps the download link for inline images it cannot or may not embed', async () => {
    const failed = await setup(htmlEmail, 200, null);
    const html = await (await renderEmail('a1', 'e1', false, 'light', failed.context)).text();
    expect(html).toContain('/bff/jmap/download/a1/b-logo/logo.png?accept=image%2Fpng');
    const huge = await setup(htmlEmail, 200, new Blob([new Uint8Array(MAX_IMAGE_BYTES + 1)]));
    expect(await (await renderEmail('a1', 'e1', false, 'light', huge.context)).text()).not.toContain(
      'data:image/png',
    );
    // Parts that are not images, or that the HTML never references, are not downloaded.
    const unreferenced = await setup({
      ...htmlEmail,
      attachments: [
        { partId: '4', blobId: 'b-doc', type: 'application/pdf', cid: '<logo>', name: 'a.pdf' },
        { partId: '5', blobId: 'b-x', type: 'image/png', cid: '<other>', name: 'x.png' },
        { partId: '6', blobId: 'b-y', type: 'image/png', cid: null, name: 'y.png' },
      ],
    });
    await renderEmail('a1', 'e1', false, 'light', unreferenced.context);
    expect(unreferenced.requests.filter((request) => request.url.includes('/jmap/download/'))).toEqual([]);
  });

  it('renders plain-text messages with links and escapes markup', async () => {
    const { context } = await setup({
      bodyValues: { t: { value: 'Zobacz https://example.com/a?b=1 <b>nie</b>' } },
      htmlBody: [{ partId: 't', blobId: 'b', type: 'text/plain', cid: null, name: null }],
      textBody: [{ partId: 't', blobId: 'b', type: 'text/plain', cid: null, name: null }],
      attachments: [],
    });
    const text = await (await renderEmail('a1', 'e1', false, 'light', context)).text();
    expect(text).toContain('<a href="https://example.com/a?b=1">https://example.com/a?b=1</a>');
    expect(text).toContain('&#60;b&#62;nie&#60;/b&#62;');
    expect(textToHtml('a\nb')).toBe('<div style="white-space:pre-wrap">a\nb</div>');
  });

  it('renders an empty body for messages without readable parts', async () => {
    const { context } = await setup({ bodyValues: {}, htmlBody: [], textBody: [], attachments: [] });
    expect((await renderEmail('a1', 'e1', false, 'light', context)).status).toBe(200);
    const unfetched = await setup({
      bodyValues: {},
      htmlBody: [{ partId: 'h', blobId: null, type: 'text/html', cid: null, name: null }],
      textBody: [],
      attachments: [],
    });
    expect((await renderEmail('a1', 'e1', false, 'light', unfetched.context)).status).toBe(200);
  });

  it('names unnamed inline parts, tolerates missing text values and uses the global fetch', async () => {
    const unnamed = await setup({
      ...htmlEmail,
      attachments: [{ partId: '3', blobId: 'b-logo', type: 'image/png', cid: '<logo>', name: null }],
    });
    const html = await (await renderEmail('a1', 'e1', false, 'light', unnamed.context)).text();
    expect(html).toContain('data:image/png;base64,');
    expect(unnamed.requests.map((request) => request.url)).toContain(
      'http://127.0.0.1:12080/jmap/download/a1/b-logo/inline?accept=image%2Fpng',
    );

    const noValue = await setup({
      bodyValues: {},
      htmlBody: [],
      textBody: [{ partId: 't', blobId: 'b', type: 'text/plain', cid: null, name: null }],
      attachments: [],
    });
    expect((await renderEmail('a1', 'e1', false, 'light', noValue.context)).status).toBe(200);

    const { fetch: scripted, ...withoutFetch } = noValue.context;
    const original = globalThis.fetch;
    globalThis.fetch = scripted;
    try {
      expect((await renderEmail('a1', 'e1', false, 'light', withoutFetch)).status).toBe(200);
    } finally {
      globalThis.fetch = original;
    }
  });

  it('answers 401, 404 and 502 for missing sessions, messages and mail server failures', async () => {
    const missing = await setup(null);
    expect((await renderEmail('a1', 'e1', false, 'light', missing.context)).status).toBe(404);
    expect(
      (await renderEmail('a1', 'e1', false, 'light', { ...missing.context, sessionId: undefined })).status,
    ).toBe(401);
    expect(
      (await renderEmail('a1', 'e1', false, 'light', { ...missing.context, sessionId: 'gone' })).status,
    ).toBe(401);
    const withoutMailbox = await setup(htmlEmail);
    const noMailboxSession = await withoutMailbox.sessions.create({
      subject: 'u2',
      email: 'ola@example.com',
      name: 'Ola',
      idToken: 'id',
      refreshToken: null,
      access: { home: { token: 'home', expiresAt: Date.now() + 300_000 } },
      createdAt: Date.now(),
    });
    const refused = await renderEmail('a1', 'e1', false, 'light', {
      ...withoutMailbox.context,
      sessionId: noMailboxSession,
    });
    expect(refused.status).toBe(401);
    expect(withoutMailbox.requests).toEqual([]);
    const failing = await setup(null, 500);
    expect((await renderEmail('a1', 'e1', false, 'light', failing.context)).status).toBe(502);
    const broken = {
      ...missing.context,
      sessions: { mailToken: () => Promise.reject(new Error('valkey')) } as unknown as SessionStore,
    };
    await expect(renderEmail('a1', 'e1', false, 'light', broken)).rejects.toThrow('valkey');
  });

  it('adds a header and a print script allowed by hash, without the sandbox, for printing', async () => {
    const { context, requests } = await setup({
      ...htmlEmail,
      subject: 'Plan <tygodnia>',
      from: [{ name: 'Anna', email: 'anna@example.com' }],
      to: [{ name: null, email: 'jan@example.com' }],
      cc: [{ name: 'Ewa', email: 'ewa@example.com' }],
      receivedAt: '2026-10-11T08:00:00Z',
    });
    const response = await renderEmail('a1', 'e1', false, 'light', context, PRINT_LABELS.pl);
    expect(response.status).toBe(200);
    const sent = requests[0]?.body as { methodCalls: [string, { properties: string[] }, string][] };
    expect(sent.methodCalls[0]?.[1].properties).toEqual(
      expect.arrayContaining(['from', 'to', 'cc', 'subject', 'receivedAt']),
    );
    const csp = response.headers.get('content-security-policy') ?? '';
    expect(csp).toMatch(/script-src 'sha256-[A-Za-z0-9+/=]+'/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('sandbox');
    const html = await response.text();
    expect(html).toContain('window.print()');
    const document = new JSDOM(html).window.document;
    expect(document.querySelectorAll('script')).toHaveLength(1);
    expect(document.querySelector('h1')?.textContent).toBe('Plan <tygodnia>');
    const header = document.body.textContent;
    expect(header).toContain('Od: Anna <anna@example.com>');
    expect(header).toContain('Do: jan@example.com');
    expect(header).toContain('DW: Ewa <ewa@example.com>');
    expect(header).toContain('Data: 2026-10-11T08:00:00Z');
    const english = await renderEmail('a1', 'e1', false, 'light', context, PRINT_LABELS.en);
    expect(await english.text()).toContain('From:');
  });

  it('is reachable through the route handlers', async () => {
    const { context, key, sessions, sessionId } = await setup(htmlEmail);
    useRuntime({
      auth: {
        oidc: context.oidc,
        sessions,
        key,
        publicUrl: PUBLIC,
      },
      mailTokens: context.mailTokens,
      jmapUrl: context.jmapUrl,
      publicOrigin: PUBLIC,
      accountCenterUrl: `${PUBLIC}/mailboxes`,
      controlPlaneUrl: 'http://127.0.0.1:13002',
      assistantUrl: null,
      fetch: context.fetch,
    });
    const cookie = `${SESSION_COOKIE}=${sessionId}`;
    const rendered = await render(
      new Request(`${PUBLIC}/api/render?account=a1&email=e1&remote=1&theme=dark`, { headers: { cookie } }),
    );
    expect(rendered.status).toBe(200);
    const printed = await render(
      new Request(`${PUBLIC}/api/render?account=a1&email=e1&print=1&lang=en`, { headers: { cookie } }),
    );
    expect(printed.status).toBe(200);
    expect(printed.headers.get('content-security-policy')).toContain('script-src');
    expect(await printed.text()).toContain('From:');
    const plain = await render(new Request(`${PUBLIC}/api/render`, { headers: { cookie } }));
    expect(plain.status).toBe(200);
    expect((await imageProxy(new Request(`${PUBLIC}/api/image-proxy?url=http://127.0.0.1/x`))).status).toBe(
      401,
    );
    expect(
      (
        await imageProxy(
          new Request(`${PUBLIC}/api/image-proxy?url=http://127.0.0.1/x`, { headers: { cookie } }),
        )
      ).status,
    ).toBe(403);
    // The sandboxed frame has no cookie: a signed link is enough, an expired or altered one is not.
    const signed = signedImageLink(key, 'http://127.0.0.1/x');
    expect((await imageProxy(new Request(`${PUBLIC}${signed}`))).status).toBe(403);
    const expired = signedImageLink(key, 'http://127.0.0.1/x', Date.now() - 2 * IMAGE_LINK_SECONDS * 1000);
    expect((await imageProxy(new Request(`${PUBLIC}${expired}`))).status).toBe(401);
    const altered = signed.replace('127.0.0.1', '127.0.0.2');
    expect((await imageProxy(new Request(`${PUBLIC}${altered}`))).status).toBe(401);
    useRuntime({
      auth: {
        oidc: context.oidc,
        sessions,
        key,
        publicUrl: PUBLIC,
      },
      mailTokens: context.mailTokens,
      jmapUrl: context.jmapUrl,
      publicOrigin: PUBLIC,
      accountCenterUrl: `${PUBLIC}/mailboxes`,
      controlPlaneUrl: 'http://127.0.0.1:13002',
      assistantUrl: null,
    });
    expect(typeof render).toBe('function');
  });
});

describe('signed image links', () => {
  it('accept only complete, unexpired signatures of the same URL', () => {
    const key = randomBytes(32);
    const query = new URL(signedImageLink(key, 'https://cdn.example.com/a.png'), PUBLIC).searchParams;
    expect(validImageLink(key, query)).toBe(true);
    expect(validImageLink(randomBytes(32), query)).toBe(false);
    for (const missing of ['url', 'sig', 'exp']) {
      const partial = new URLSearchParams(query);
      partial.delete(missing);
      expect(validImageLink(key, partial)).toBe(false);
    }
    const short = new URLSearchParams(query);
    short.set('sig', 'x');
    expect(validImageLink(key, short)).toBe(false);
    expect(validImageLink(key, query, Date.now() + 2 * IMAGE_LINK_SECONDS * 1000)).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
