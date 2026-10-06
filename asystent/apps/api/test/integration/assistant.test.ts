import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SQL_CLIENT } from '../../src/database/db';
import { SlotsService } from '../../src/gateway/slots.service';
import { currentPeriod } from '../../src/usage/usage.service';
import { AssistantClient, startApp, type TestApp } from '../support/app';
import { OLLAMA_MODEL } from '../support/global-setup';

const fixture = (name: string) =>
  readFileSync(
    new URL(`../../../../packages/assistant-adapters/test/fixtures/${name}`, import.meta.url),
    'utf8',
  );

type Route = (url: string, init: RequestInit) => Response | Promise<Response>;

/** Provider hosts answered from recordings; everything else (the Ollama container) is real. */
function routedFetch(routes: Record<string, Route>): typeof fetch {
  return (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    const prefix = Object.keys(routes).find((candidate) => url.startsWith(candidate));
    return prefix ? routes[prefix]!(url, init) : fetch(input, init);
  }) as typeof fetch;
}

const sse = (text: string) =>
  new Response(text, { headers: { 'content-type': 'text/event-stream' } });

const OLLAMA_ID = `nexus:ollama:${OLLAMA_MODEL}`;

describe('assistant with a local model', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await startApp();
  });
  afterAll(async () => t.close());

  const client = async (claims: Parameters<TestApp['token']>[0] = {}) =>
    new AssistantClient(t.app, await t.token(claims));

  it('lists the hosted models', async () => {
    const user = await client();
    const models = await user.request('GET', '/v1/assistant/models');
    expect(models.status).toBe(200);
    expect(models.json).toEqual({
      items: [
        {
          id: OLLAMA_ID,
          provider: 'ollama',
          model: OLLAMA_MODEL,
          label: OLLAMA_MODEL,
          source: 'nexus',
        },
      ],
      unavailableKeys: [],
    });
  });

  it('streams a chat answer, stores the conversation and continues it with history', async () => {
    const user = await client();
    const first = await user.request('POST', '/v1/assistant/chat', {
      message: 'Reply with one word: hello',
      temperature: 0,
    });
    expect(first.status).toBe(200);
    expect(first.headers['content-type']).toContain('text/event-stream');
    const [meta, ...rest] = first.events;
    expect(meta).toMatchObject({
      event: 'meta',
      data: { provider: 'ollama', model: OLLAMA_MODEL, attempt: 0 },
    });
    const conversationId = meta!.data.conversationId as string;
    expect(rest.filter((event) => event.event === 'delta').length).toBeGreaterThan(0);
    const done = rest.at(-1)!;
    expect(done.event).toBe('done');
    const usage = done.data.usage as { inputTokens: number; outputTokens: number };
    expect(usage.inputTokens).toBeGreaterThan(0);
    expect(usage.outputTokens).toBeGreaterThan(0);
    expect(usage.outputTokens).toBeLessThanOrEqual(16);
    const answer = rest
      .filter((event) => event.event === 'delta')
      .map((event) => event.data.text)
      .join('');

    const second = await user.request('POST', '/v1/assistant/chat', {
      conversationId,
      message: 'And again',
      model: OLLAMA_ID,
    });
    expect(second.events.at(-1)!.event).toBe('done');

    const stored = await user.request('GET', `/v1/assistant/conversations/${conversationId}`);
    expect(stored.json.title).toBe('Reply with one word: hello');
    expect(stored.json.messages.map((message: { role: string }) => message.role)).toEqual([
      'user',
      'assistant',
      'user',
      'assistant',
    ]);
    expect(stored.json.messages[1]).toMatchObject({
      content: answer,
      provider: 'ollama',
      model: OLLAMA_MODEL,
      finishReason: expect.stringMatching(/^(stop|length)$/),
    });
    expect(stored.json.messages[1].id).toBe(done.data.messageId);

    const usageView = await user.request('GET', '/v1/assistant/usage');
    expect(usageView.json).toMatchObject({
      period: currentPeriod(),
      requests: 2,
      ownKeyTokens: 0,
      monthlyTokenLimit: 100_000,
      requestsPerMinute: 10,
    });
    expect(usageView.json.tokens).toBeGreaterThan(0);
  });

  it('pages, renames and deletes conversations of the owner only', async () => {
    const user = await client();
    const created = [];
    for (const title of ['One', 'Two', 'Three']) {
      created.push((await user.request('POST', '/v1/assistant/conversations', { title })).json);
    }
    expect(created[0]).toMatchObject({ title: 'One' });
    const untitled = await user.request('POST', '/v1/assistant/conversations', {});
    expect(untitled.json.title).toBe('New chat');
    const page = await user.request('GET', '/v1/assistant/conversations?limit=2');
    expect(page.json.items).toHaveLength(2);
    expect(page.json.nextCursor).toEqual(expect.any(String));
    const rest = await user.request(
      'GET',
      `/v1/assistant/conversations?limit=2&cursor=${page.json.nextCursor}`,
    );
    expect(rest.status, JSON.stringify(rest.json)).toBe(200);
    expect(rest.json.nextCursor).toBeNull();
    const titles = [...page.json.items, ...rest.json.items].map((c: { title: string }) => c.title);
    expect(titles.sort()).toEqual(['New chat', 'One', 'Three', 'Two']);
    const invalidCursor = await user.request('GET', '/v1/assistant/conversations?cursor=bm9wZQ');
    expect(invalidCursor.json.items).toHaveLength(4);

    const renamed = await user.request('PATCH', `/v1/assistant/conversations/${created[0].id}`, {
      title: '  Plans   for   the   trip  ',
    });
    expect(renamed.json.title).toBe('Plans for the trip');

    const stranger = await client();
    expect(
      (await stranger.request('GET', `/v1/assistant/conversations/${created[0].id}`)).status,
    ).toBe(404);
    expect(
      (
        await stranger.request('POST', '/v1/assistant/chat', {
          conversationId: created[0].id,
          message: 'x',
        })
      ).status,
    ).toBe(404);

    expect(
      (await user.request('DELETE', `/v1/assistant/conversations/${created[0].id}`)).status,
    ).toBe(204);
    expect((await user.request('GET', `/v1/assistant/conversations/${created[0].id}`)).status).toBe(
      404,
    );
    expect((await user.request('GET', '/v1/assistant/conversations')).json.items).toHaveLength(3);
  });

  it('runs page tasks without storing them', async () => {
    const user = await client();
    const summary = await user.request('POST', '/v1/assistant/tasks/summarize', {
      content: 'Nexus One is a browser. It syncs bookmarks. It has an assistant.',
      title: 'About',
      language: 'en',
    });
    expect(summary.events[0]).toMatchObject({ event: 'meta', data: { provider: 'ollama' } });
    expect(summary.events[0]!.data).not.toHaveProperty('conversationId');
    expect(summary.events.at(-1)!.event).toBe('done');
    expect((await user.request('GET', '/v1/assistant/conversations')).json.items).toEqual([]);

    const translation = await user.request('POST', '/v1/assistant/tasks/translate', {
      content: 'Dzień dobry',
    });
    expect(translation.status).toBe(422);
    expect(translation.json.errors).toEqual([
      { pointer: '/language', detail: 'Required for translations' },
    ]);
    expect((await user.request('POST', '/v1/assistant/tasks/poem', { content: 'x' })).status).toBe(
      404,
    );
  });

  it('analyses text, Markdown, PDF and DOCX documents', async () => {
    const user = await client();
    const markdown = await user.request(
      'POST',
      '/v1/assistant/documents?filename=notes.md&instruction=What%20is%20the%20topic%3F',
      '# Trip\n\nWe go to Kraków in May.',
      { 'content-type': 'text/markdown; charset=utf-8' },
    );
    expect(markdown.status).toBe(200);
    expect(markdown.events.at(-1)!.event).toBe('done');

    const pdf = await user.request(
      'POST',
      '/v1/assistant/documents',
      minimalPdf('Quarterly report'),
      {
        'content-type': 'application/pdf',
      },
    );
    expect(pdf.events.at(-1)!.event).toBe('done');

    const docx = await user.request(
      'POST',
      '/v1/assistant/documents?language=pl',
      minimalDocx('Meeting notes for Monday'),
      { 'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
    );
    expect(docx.events.at(-1)!.event).toBe('done');

    const plain = await user.request('POST', '/v1/assistant/documents', 'Short note.', {
      'content-type': 'text/plain',
    });
    expect(plain.events.at(-1)!.event).toBe('done');
    // Four generations by the local CPU model.
  }, 480_000);

  it('rejects documents it cannot read', async () => {
    const user = await client();
    const cases: [string, string | Buffer, number, string][] = [
      ['image/png', Buffer.from([1, 2, 3]), 415, 'unsupported_media_type'],
      ['text/plain', Buffer.from([0xff, 0xfe, 0x00]), 422, 'document_unreadable'],
      ['application/pdf', 'not a pdf', 422, 'document_unreadable'],
      [
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'not a zip',
        422,
        'document_unreadable',
      ],
      ['text/markdown', '   \n  ', 422, 'document_empty'],
      ['application/pdf', minimalPdf(''), 422, 'document_empty'],
    ];
    for (const [type, body, status, code] of cases) {
      const response = await user.request('POST', '/v1/assistant/documents', body, {
        'content-type': type,
      });
      expect([type, response.status, response.json?.code]).toEqual([type, status, code]);
    }
    const empty = await user.request('POST', '/v1/assistant/documents', undefined, {
      'content-type': 'text/markdown',
    });
    expect(empty.status).toBe(422);
  });

  it('rejects unknown models, missing scopes and exhausted allowances', async () => {
    const user = await client();
    const unknown = await user.request('POST', '/v1/assistant/chat', {
      message: 'x',
      model: 'nexus:openai:gpt-5',
    });
    expect(unknown.status).toBe(422);
    expect(unknown.json.code).toBe('model_not_found');
    const other = await user.request('POST', '/v1/assistant/chat', {
      message: 'x',
      model: 'bogus',
    });
    expect(other.json.code).toBe('model_not_found');

    const noScope = await client({ scope: 'nexus.cloud' });
    expect((await noScope.request('GET', '/v1/assistant/models')).status).toBe(403);

    const accountId = randomUUID();
    const sqlClient = t.app.get(SQL_CLIENT);
    await sqlClient`insert into assistant.usage_counters (account_id, period, tokens, requests)
      values (${accountId}, ${currentPeriod()}, 100000, 3)`;
    const spent = await client({ sub: accountId });
    const refused = await spent.request('POST', '/v1/assistant/tasks/explain', { content: 'x' });
    expect(refused.status).toBe(429);
    expect(refused.json.code).toBe('assistant_quota_exceeded');
    const pro = await client({ sub: accountId, plan: 'pro' });
    const usage = await pro.request('GET', '/v1/assistant/usage');
    expect(usage.json.monthlyTokenLimit).toBe(10_000_000);
  });

  it('queues requests for a free slot and gives up after the wait limit', async () => {
    const limited = await startApp({
      ASSISTANT_MAX_CONCURRENT_PER_ACCOUNT: '1',
      ASSISTANT_QUEUE_WAIT_MS: '300',
    });
    try {
      const accountId = randomUUID();
      const user = new AssistantClient(limited.app, await limited.token({ sub: accountId }));
      const slots = limited.app.get(SlotsService);
      const release = await slots.acquire(accountId);
      const busy = await user.request('POST', '/v1/assistant/tasks/explain', { content: 'x' });
      expect(busy.status).toBe(429);
      expect(busy.json.code).toBe('queue_timeout');
      expect(busy.headers['retry-after']).toBe('5');
      setTimeout(() => void release(), 100);
      const served = await user.request('POST', '/v1/assistant/tasks/explain', { content: 'x' });
      expect(served.events.at(-1)!.event).toBe('done');
      await release();
    } finally {
      await limited.close();
    }
  });
});

describe('model fallback and provider failures', () => {
  let calls: string[];
  let openAi: Route;
  let t: TestApp;
  beforeAll(async () => {
    t = await startApp(
      {
        OPENAI_API_KEY: 'sk-nexus-test',
        ASSISTANT_SERVER_MODELS: `openai:gpt-test,ollama:${OLLAMA_MODEL}`,
      },
      routedFetch({
        'https://api.openai.com/': (url, init) => {
          calls.push(url);
          return openAi(url, init);
        },
      }),
    );
  });
  afterAll(async () => t.close());

  it('falls back to the next model before any text was sent', async () => {
    calls = [];
    openAi = () => new Response('overloaded', { status: 503 });
    const user = new AssistantClient(t.app, await t.token());
    const answer = await user.request('POST', '/v1/assistant/tasks/explain', { content: 'Cats' });
    expect(
      answer.events.filter((event) => event.event === 'meta').map((event) => event.data),
    ).toEqual([
      { provider: 'openai', model: 'gpt-test', attempt: 0 },
      { provider: 'ollama', model: OLLAMA_MODEL, attempt: 1 },
    ]);
    expect(answer.events.at(-1)!.event).toBe('done');
    expect(calls).toEqual(['https://api.openai.com/v1/chat/completions']);
  });

  it('uses the requested hosted model first', async () => {
    openAi = () => sse(fixture('openai-chat.sse'));
    const user = new AssistantClient(t.app, await t.token());
    const answer = await user.request('POST', '/v1/assistant/chat', {
      message: 'Hi',
      model: 'nexus:openai:gpt-test',
    });
    const text = answer.events
      .filter((event) => event.event === 'delta')
      .map((event) => event.data.text)
      .join('');
    expect(text).toBe('Hello! How can I help?');
    expect(answer.events.at(-1)!.data).toMatchObject({
      finishReason: 'stop',
      usage: { inputTokens: 19, outputTokens: 7 },
    });
  });

  it('reports a failure after text was streamed as an error event and keeps the partial answer', async () => {
    openAi = () => sse('data: {"choices":[{"delta":{"content":"Partial"}}]}\n\n');
    const user = new AssistantClient(t.app, await t.token());
    const answer = await user.request('POST', '/v1/assistant/chat', {
      message: 'Hi',
      model: 'nexus:openai:gpt-test',
    });
    expect(answer.events.map((event) => event.event)).toEqual(['meta', 'delta', 'error']);
    expect(answer.events.at(-1)!.data).toEqual({
      code: 'provider_protocol_error',
      title: 'The provider sent an invalid response',
      retryable: true,
    });
    const conversationId = answer.events[0]!.data.conversationId as string;
    const stored = await user.request('GET', `/v1/assistant/conversations/${conversationId}`);
    expect(stored.json.messages[1]).toMatchObject({ content: 'Partial', finishReason: 'error' });
  });

  it('stops on failures another model would repeat and forwards Retry-After', async () => {
    openAi = () => new Response('{"error":{"code":"context_length_exceeded"}}', { status: 400 });
    const user = new AssistantClient(t.app, await t.token());
    const tooLong = await user.request('POST', '/v1/assistant/tasks/explain', { content: 'x' });
    expect(tooLong.events.map((event) => event.event)).toEqual(['meta', 'error']);
    expect(tooLong.events[1]!.data.code).toBe('provider_bad_request');

    const single = await startApp(
      { OPENAI_API_KEY: 'sk', ASSISTANT_SERVER_MODELS: 'openai:gpt-test' },
      routedFetch({
        'https://api.openai.com/': () =>
          new Response('', { status: 429, headers: { 'retry-after': '20' } }),
      }),
    );
    try {
      const limited = new AssistantClient(single.app, await single.token());
      const answer = await limited.request('POST', '/v1/assistant/tasks/explain', { content: 'x' });
      expect(answer.events.at(-1)!.data).toEqual({
        code: 'provider_rate_limited',
        title: 'The model provider is rate limiting',
        retryable: true,
        retryAfterSeconds: 20,
      });
    } finally {
      await single.close();
    }
  });

  it('enforces the per-minute request limit of the plan', async () => {
    openAi = () => sse(fixture('openai-chat.sse'));
    const user = new AssistantClient(t.app, await t.token());
    const statuses = [];
    for (let index = 0; index < 11; index += 1) {
      statuses.push(
        (await user.request('POST', '/v1/assistant/tasks/explain', { content: 'x' })).status,
      );
    }
    expect(statuses.slice(0, 10).every((status) => status === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});

describe('own provider keys', () => {
  let anthropic: Route;
  let t: TestApp;
  beforeAll(async () => {
    t = await startApp(
      {},
      routedFetch({ 'https://api.anthropic.com/': (url, init) => anthropic(url, init) }),
    );
  });
  afterAll(async () => t.close());

  const models = () =>
    Response.json({ data: [{ id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5' }] });

  it('verifies, encrypts, lists, uses and deletes a key', async () => {
    const secret = 'sk-ant-api03-secret-value-1234';
    const received: string[] = [];
    anthropic = (url, init) => {
      received.push(new Headers(init.headers).get('x-api-key')!);
      return url.includes('/v1/models') ? models() : sse(fixture('anthropic-messages.sse'));
    };
    const accountId = randomUUID();
    const user = new AssistantClient(t.app, await t.token({ sub: accountId }));
    const added = await user.request('POST', '/v1/assistant/provider-keys', {
      provider: 'anthropic',
      secret,
      label: 'Work',
    });
    expect(added.status).toBe(201);
    expect(added.json).toMatchObject({ provider: 'anthropic', label: 'Work', lastFour: '1234' });
    expect(JSON.stringify(added.json)).not.toContain(secret);

    const sqlClient = t.app.get(SQL_CLIENT);
    const [row] =
      await sqlClient`select secret from assistant.provider_keys where id = ${added.json.id}`;
    expect(Buffer.from(row!.secret).includes(Buffer.from(secret))).toBe(false);
    expect(Buffer.from(row!.secret).includes(Buffer.from('secret-value'))).toBe(false);

    const listed = await user.request('GET', '/v1/assistant/provider-keys');
    expect(listed.json.items).toEqual([added.json]);

    const catalog = await user.request('GET', '/v1/assistant/models');
    const own = catalog.json.items.find((model: { source: string }) => model.source === 'own_key');
    expect(own).toEqual({
      id: `key:${added.json.id}:claude-opus-5-5`,
      provider: 'anthropic',
      model: 'claude-opus-5-5',
      label: 'Claude Opus 5.5 (Work)',
      source: 'own_key',
      keyId: added.json.id,
    });
    // Cached model list: no second provider call.
    const before = received.length;
    await user.request('GET', '/v1/assistant/models');
    expect(received.length).toBe(before);

    const answer = await user.request('POST', '/v1/assistant/chat', {
      message: 'Hi',
      model: own.id,
    });
    expect(answer.events.at(-1)!.data).toMatchObject({
      usage: { inputTokens: 25, outputTokens: 15 },
    });
    expect(received.every((key) => key === secret)).toBe(true);
    const usage = await user.request('GET', '/v1/assistant/usage');
    expect(usage.json).toMatchObject({ tokens: 0, ownKeyTokens: 40, requests: 1 });

    const stranger = new AssistantClient(t.app, await t.token());
    const stolen = await stranger.request('POST', '/v1/assistant/chat', {
      message: 'x',
      model: own.id,
    });
    expect(stolen.status).toBe(404);
    expect(
      (await stranger.request('DELETE', `/v1/assistant/provider-keys/${added.json.id}`)).status,
    ).toBe(404);

    expect(
      (await user.request('DELETE', `/v1/assistant/provider-keys/${added.json.id}`)).status,
    ).toBe(204);
    expect((await user.request('GET', '/v1/assistant/provider-keys')).json.items).toEqual([]);
  });

  it('rejects keys the provider refuses and keeps nothing when it is unreachable', async () => {
    const user = new AssistantClient(t.app, await t.token());
    anthropic = () => new Response('{"type":"error"}', { status: 401 });
    const refused = await user.request('POST', '/v1/assistant/provider-keys', {
      provider: 'anthropic',
      secret: 'sk-ant-wrong-key',
    });
    expect(refused.status).toBe(422);
    expect(refused.json.code).toBe('provider_key_invalid');
    anthropic = () => new Response('', { status: 503 });
    const down = await user.request('POST', '/v1/assistant/provider-keys', {
      provider: 'anthropic',
      secret: 'sk-ant-other-key',
    });
    expect(down.status).toBe(502);
    expect((await user.request('GET', '/v1/assistant/provider-keys')).json.items).toEqual([]);
    const invalid = await user.request('POST', '/v1/assistant/provider-keys', {
      provider: 'ollama',
      secret: 'whatever-key',
    });
    expect(invalid.status).toBe(422);
  });

  it('limits the number of keys and reports keys whose models cannot be listed', async () => {
    anthropic = models;
    const accountId = randomUUID();
    const user = new AssistantClient(t.app, await t.token({ sub: accountId }));
    const sqlClient = t.app.get(SQL_CLIENT);
    for (let index = 0; index < 20; index += 1) {
      await sqlClient`insert into assistant.provider_keys (account_id, provider, secret, label, last_four)
        values (${accountId}, 'openai', ${Buffer.from([1, 0])}, ${`k${index}`}, 'abcd')`;
    }
    const full = await user.request('POST', '/v1/assistant/provider-keys', {
      provider: 'anthropic',
      secret: 'sk-ant-one-more',
    });
    expect(full.status).toBe(409);
    expect(full.json.code).toBe('key_limit_reached');
    // The stored placeholders are not valid ciphertexts, so listing their models fails.
    const catalog = await user.request('GET', '/v1/assistant/models');
    expect(catalog.json.unavailableKeys).toHaveLength(20);
    expect(catalog.json.items.every((model: { source: string }) => model.source === 'nexus')).toBe(
      true,
    );
  });
});

describe('account data', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await startApp(
      {},
      routedFetch({
        'https://api.anthropic.com/': () => Response.json({ data: [{ id: 'claude-opus-5-5' }] }),
      }),
    );
  });
  afterAll(async () => t.close());

  it('exports and erases everything of an account on request of Nexus Account', async () => {
    const accountId = randomUUID();
    const user = new AssistantClient(t.app, await t.token({ sub: accountId }));
    await user.request('POST', '/v1/assistant/chat', { message: 'Remember me' });
    const removed = await user.request('POST', '/v1/assistant/conversations', { title: 'Old' });
    await user.request('DELETE', `/v1/assistant/conversations/${removed.json.id}`);
    await user.request('POST', '/v1/assistant/provider-keys', {
      provider: 'anthropic',
      secret: 'sk-ant-export-5678',
    });

    const exported = await user.request('GET', '/v1/me/export');
    expect(exported.json.format).toBe('nexus-assistant-export/1');
    expect(exported.json.conversations).toHaveLength(2);
    expect(exported.json.conversations[0].messages[0]).toMatchObject({
      role: 'user',
      content: 'Remember me',
      model: null,
    });
    expect(exported.json.conversations[1]).toMatchObject({ title: 'Old', deleted: true });
    expect(exported.json.providerKeys).toEqual([
      { provider: 'anthropic', label: 'anthropic', lastFour: '5678' },
    ]);
    expect(exported.json.usage[0]).toMatchObject({ period: currentPeriod(), requests: 1 });
    expect(JSON.stringify(exported.json)).not.toContain('sk-ant-export');

    const empty = new AssistantClient(t.app, await t.token());
    expect((await empty.request('GET', '/v1/me/export')).json).toMatchObject({
      conversations: [],
      providerKeys: [],
      usage: [],
    });

    const portal = await user.request('DELETE', `/v1/internal/accounts/${accountId}`);
    expect(portal.status).toBe(403);
    const other = new AssistantClient(
      t.app,
      await t.token({ sub: randomUUID(), scope: 'internal', svc: 'account' }),
    );
    expect((await other.request('DELETE', `/v1/internal/accounts/${accountId}`)).status).toBe(403);
    const cloud = new AssistantClient(
      t.app,
      await t.token({ sub: accountId, scope: 'internal', svc: 'cloud' }),
    );
    expect((await cloud.request('DELETE', `/v1/internal/accounts/${accountId}`)).status).toBe(403);
    const account = new AssistantClient(
      t.app,
      await t.token({ sub: accountId, scope: 'internal', svc: 'account' }),
    );
    expect((await account.request('DELETE', `/v1/internal/accounts/${accountId}`)).status).toBe(
      204,
    );

    const sqlClient = t.app.get(SQL_CLIENT);
    const [counts] = await sqlClient`select
      (select count(*) from assistant.conversations where account_id = ${accountId})::int as conversations,
      (select count(*) from assistant.provider_keys where account_id = ${accountId})::int as keys,
      (select count(*) from assistant.usage_counters where account_id = ${accountId})::int as usage`;
    expect(counts).toEqual({ conversations: 0, keys: 0, usage: 0 });
  });

  it('purges conversations deleted before the retention cut-off', async () => {
    const user = new AssistantClient(t.app, await t.token());
    const conversation = await user.request('POST', '/v1/assistant/conversations', { title: 'x' });
    await user.request('DELETE', `/v1/assistant/conversations/${conversation.json.id}`);
    const { ConversationsService } = await import('../../src/conversations/conversations.service');
    const service = t.app.get(ConversationsService);
    const sqlClient = t.app.get(SQL_CLIENT);
    const find = () =>
      sqlClient`select id from assistant.conversations where id = ${conversation.json.id}`;
    // Other tests share the database and may leave older deleted rows, so
    // only this conversation is checked.
    await service.purgeDeleted(new Date(Date.now() - 60_000));
    expect(await find()).toHaveLength(1);
    expect(await service.purgeDeleted(new Date(Date.now() + 60_000))).toBeGreaterThanOrEqual(1);
    expect(await find()).toHaveLength(0);
  });
});

/** Smallest valid PDF with one page of text (PDF 1.4, Helvetica). */
function minimalPdf(text: string): Buffer {
  const stream = text ? `BT /F1 24 Tf 72 720 Td (${text}) Tj ET` : '';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) body += `${String(offset).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, 'latin1');
}

/** Smallest DOCX (stored ZIP) with one paragraph. */
function minimalDocx(text: string): Buffer {
  const files: Record<string, string> = {
    '[Content_Types].xml':
      '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels':
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`,
  };
  return storedZip(files);
}

function storedZip(files: Record<string, string>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.from(content, 'utf8');
    const nameBytes = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    locals.push(local, nameBytes, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}
