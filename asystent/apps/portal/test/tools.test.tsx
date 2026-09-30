import { cleanup, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answerEvents, ApiError, call, createAssistantApi } from '../src/api/client';
import { useApi } from '../src/session';
import { pickLocale, translator } from '../src/i18n';
import { Markdown } from '../src/Markdown';
import { navigation } from '../src/navigation';
import { documentType } from '../src/pages/Tools';
import { FakeApi, json, MODEL, problem, renderApp, sse } from './support';

let fake: FakeApi;
beforeEach(() => {
  fake = new FakeApi();
  vi.spyOn(navigation, 'assign').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const result = (text: string) =>
  sse([
    ['meta', { provider: 'ollama', model: 'm', attempt: 0 }],
    ['delta', { text }],
    ['done', { finishReason: 'stop', usage: { inputTokens: 1, outputTokens: 1 } }],
  ]);

describe('pages and documents', () => {
  it('runs a text task with the chosen language', async () => {
    fake.on('POST /assistant-api/v1/assistant/tasks/{task}', () => result('- Point one'));
    renderApp(fake, '/tools');
    await userEvent.selectOptions(await screen.findByLabelText('Task'), 'translate');
    const language = screen.getByLabelText(/Target language/);
    await userEvent.clear(language);
    await userEvent.type(language, 'de');
    await userEvent.type(screen.getByLabelText('Text'), 'Dzień dobry');
    await userEvent.click(screen.getByRole('button', { name: 'Run' }));
    expect(await screen.findByText('Point one')).toBeTruthy();
    const request = fake.last('POST /assistant-api/v1/assistant/tasks/{task}')!;
    expect(request.path).toBe('/assistant-api/v1/assistant/tasks/translate');
    expect(request.body).toEqual({ content: 'Dzień dobry', language: 'de' });
  });

  it('uploads a document with its media type and question, and stops the analysis', async () => {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => (release = resolve));
    fake.on('POST /assistant-api/v1/assistant/documents', (request) =>
      sse(
        [
          ['meta', { provider: 'ollama', model: 'm', attempt: 0 }],
          ['delta', { text: 'The report says' }],
          ['done', { finishReason: 'stop', usage: { inputTokens: 1, outputTokens: 1 } }],
        ],
        { hold, signal: request.signal },
      ),
    );
    renderApp(fake, '/tools');
    const input = await screen.findByLabelText(/Document/);
    await userEvent.upload(input, new File(['# Notes'], 'notes.md'));
    await userEvent.type(screen.getByLabelText(/Question/), 'Topic?');
    await userEvent.click(screen.getByRole('button', { name: 'Analyse document' }));
    expect(await screen.findByText('The report says')).toBeTruthy();
    const request = fake.last('POST /assistant-api/v1/assistant/documents')!;
    expect(request.headers.get('content-type')).toBe('text/markdown');
    expect(request.url.searchParams.get('filename')).toBe('notes.md');
    expect(request.url.searchParams.get('instruction')).toBe('Topic?');
    expect(await (request.body as Blob).text()).toBe('# Notes');
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(await screen.findByText('Stopped.')).toBeTruthy();
    release();
  });

  it('reports rejected documents', async () => {
    fake.on('POST /assistant-api/v1/assistant/documents', () => problem('document_empty', 422));
    renderApp(fake, '/tools');
    await userEvent.upload(
      await screen.findByLabelText(/Document/),
      new File(['%PDF'], 'scan.pdf', { type: 'application/pdf' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Analyse document' }));
    expect(await screen.findByText('The document contains no text.')).toBeTruthy();
    expect(
      fake.last('POST /assistant-api/v1/assistant/documents')!.url.searchParams.has('instruction'),
    ).toBe(false);
  });

  it('guesses media types the browser leaves empty', () => {
    expect(documentType(new File([''], 'a.MD'))).toBe('text/markdown');
    expect(documentType(new File([''], 'a.txt'))).toBe('text/plain');
    expect(documentType(new File([''], 'a.pdf', { type: 'application/pdf' }))).toBe(
      'application/pdf',
    );
  });
});

describe('models and keys', () => {
  it('shows usage and models, adds and removes a key', async () => {
    let keys: unknown[] = [];
    fake.on('GET /assistant-api/v1/assistant/provider-keys', () => json({ items: keys }));
    fake.on('GET /assistant-api/v1/assistant/models', () =>
      json({
        items: [
          MODEL,
          ...(keys.length
            ? [
                {
                  id: 'key:k1:gpt-5',
                  provider: 'openai',
                  model: 'gpt-5',
                  label: 'gpt-5 (Work)',
                  source: 'own_key',
                  keyId: 'k1',
                },
              ]
            : []),
        ],
        unavailableKeys: keys.length ? ['k1'] : [],
      }),
    );
    fake.on('POST /assistant-api/v1/assistant/provider-keys', async (request) => {
      const body = (await request.json()) as { secret: string; label?: string; provider: string };
      if (body.secret === 'bad-key-value') return problem('provider_key_invalid', 422);
      keys = [
        {
          id: 'k1',
          provider: body.provider,
          label: body.label ?? body.provider,
          lastFour: body.secret.slice(-4),
          createdAt: '2026-09-01T10:00:00.000Z',
        },
      ];
      return json(keys[0], 201);
    });
    fake.on('DELETE /assistant-api/v1/assistant/provider-keys/{id}', () => {
      keys = [];
      return new Response(null, { status: 204 });
    });
    renderApp(fake, '/settings');
    expect(await screen.findByText('1,200 of 100,000 tokens on Nexus models')).toBeTruthy();
    expect(screen.getByText('40 tokens on your own keys')).toBeTruthy();
    expect(await screen.findByText('No keys added')).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText('Provider'), 'anthropic');
    await userEvent.type(screen.getByLabelText(/API key/), 'bad-key-value');
    await userEvent.click(screen.getByRole('button', { name: 'Add key' }));
    expect(await screen.findByText('The provider rejected the key.')).toBeTruthy();
    await userEvent.clear(screen.getByLabelText(/API key/));
    await userEvent.type(screen.getByLabelText(/API key/), 'sk-good-9876');
    await userEvent.type(screen.getByLabelText(/Name/), 'Work');
    await userEvent.click(screen.getByRole('button', { name: 'Add key' }));
    expect(await screen.findByText(/ending in 9876/)).toBeTruthy();
    expect(fake.last('POST /assistant-api/v1/assistant/provider-keys')!.body).toEqual({
      provider: 'anthropic',
      secret: 'sk-good-9876',
      label: 'Work',
    });
    expect(await screen.findByText('gpt-5 (Work)')).toBeTruthy();
    expect(screen.getByText('The provider did not answer for this key.')).toBeTruthy();
    const keysSection = screen.getByRole('region', { name: 'Your provider keys' });
    await userEvent.click(within(keysSection).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('No keys added')).toBeTruthy();
  });
});

describe('helpers', () => {
  it('renders Markdown safely', () => {
    const { container } = render(
      <Markdown
        text={
          '# Title\n\n<script>alert(1)</script>\n\n[site](https://example.com)\n\n```js\nconst a = 1;\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |'
        }
      />,
    );
    expect(container.querySelector('script')).toBeNull();
    const link = screen.getByRole('link', { name: 'site' });
    expect(link.getAttribute('rel')).toBe('noopener noreferrer nofollow');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(container.querySelector('code.hljs')).not.toBeNull();
    expect(container.querySelector('table')).not.toBeNull();
  });

  it('translates and formats', () => {
    expect(pickLocale(['pl-PL'])).toBe('pl');
    expect(pickLocale(['de'])).toBe('en');
    const pl = translator('pl');
    expect(pl.number(1200)).toBe('1200');
    expect(pl.t('settings.keyEnding', { last: '1234' })).toBe('kończy się na 1234');
    expect(pl.t('settings.keyEnding')).toBe('kończy się na {last}');
    expect(pl.problem('queue_timeout', 'x')).toBe(
      'Copilot jest teraz zajęty. Spróbuj za kilka sekund.',
    );
    expect(pl.problem('unknown', 'fallback')).toBe('fallback');
    expect(pl.date('2026-09-01T10:00:00.000Z')).toContain('2026');
  });

  it('turns transport failures and empty streams into ApiError', async () => {
    await expect(call(Promise.reject(new Error('offline')))).rejects.toMatchObject({
      code: 'network_error',
    });
    await expect(
      call(Promise.resolve({ error: 'x', response: new Response(null, { status: 502 }) })),
    ).rejects.toBeInstanceOf(ApiError);
    const error = new ApiError({
      type: 't',
      title: 'T',
      status: 422,
      code: 'validation_failed',
      errors: [{ pointer: '/a', detail: 'Bad' }],
    });
    expect(error.field('/a')).toBe('Bad');
    expect(error.field('/b')).toBeUndefined();
    const empty = answerEvents(
      Promise.resolve({ data: null, response: new Response(null, { status: 200 }) }),
    );
    await expect(empty[Symbol.asyncIterator]().next()).rejects.toMatchObject({
      code: 'network_error',
    });
    const unnamed = answerEvents(
      Promise.resolve({
        data: new Response('data: {"x":1}\n\n').body!,
        response: new Response(null, { status: 200 }),
      }),
    );
    const events = [];
    for await (const event of unnamed) events.push(event);
    expect(events).toEqual([]);
  });

  it('needs the API provider and uses the browser fetch by default', () => {
    expect(() => renderHook(() => useApi())).toThrow('useApi outside ApiProvider');
    expect(createAssistantApi().client).toBeTruthy();
  });

  it('refreshes the Account token when the exchange finds it expired', async () => {
    let exchanges = 0;
    fake.on('POST /v1/auth/service-token', () =>
      ++exchanges === 2
        ? problem('token_expired', 401)
        : json({
            accessToken: `assistant-token-${exchanges}`,
            expiresIn: 1,
            audience: 'assistant',
          }),
    );
    renderApp(fake, '/settings');
    expect(await screen.findByText(/on Nexus models/)).toBeTruthy();
    // The one-second token is renewed on the next call: 401, refresh, retry.
    await waitFor(() => expect(exchanges).toBeGreaterThanOrEqual(3));
    expect(
      fake.requests.filter((r) => r.path === '/v1/auth/refresh').length,
    ).toBeGreaterThanOrEqual(2);
  });

  it('treats a stream that ends without a result as failed', async () => {
    fake.on('POST /assistant-api/v1/assistant/tasks/{task}', () =>
      sse([
        ['meta', { provider: 'ollama', model: 'm', attempt: 0 }],
        ['delta', { text: 'Half' }],
      ]),
    );
    renderApp(fake, '/tools');
    await userEvent.type(await screen.findByLabelText('Text'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Run' }));
    expect((await screen.findAllByText('Something went wrong')).length).toBeGreaterThan(0);
    expect(fake.last('POST /assistant-api/v1/assistant/tasks/{task}')!.body).toEqual({
      content: 'x',
      language: 'en',
    });
  });

  it('keeps the latest answer when a new one starts', async () => {
    let calls = 0;
    fake.on('POST /assistant-api/v1/assistant/tasks/{task}', () => {
      calls += 1;
      return result(`Answer ${calls}`);
    });
    renderApp(fake, '/tools');
    await userEvent.type(await screen.findByLabelText('Text'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Run' }));
    expect(await screen.findByText('Answer 1')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Run' }));
    await waitFor(() => expect(screen.getByText('Answer 2')).toBeTruthy());
    expect(screen.queryByText('Answer 1')).toBeNull();
  });
});
