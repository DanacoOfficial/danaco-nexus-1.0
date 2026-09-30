import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { navigation } from '../src/navigation';
import {
  CONVERSATION,
  conversation,
  FakeApi,
  json,
  message,
  MODEL,
  problem,
  renderApp,
  sse,
} from './support';

let fake: FakeApi;
let assign: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  fake = new FakeApi();
  assign = vi.spyOn(navigation, 'assign').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const answer = (text: string[], extra: Record<string, unknown> = {}) =>
  sse([
    ['meta', { provider: 'ollama', model: MODEL.model, attempt: 0, conversationId: CONVERSATION }],
    ...text.map((part): [string, unknown] => ['delta', { text: part }]),
    [
      'done',
      {
        finishReason: 'stop',
        usage: { inputTokens: 5, outputTokens: 3 },
        messageId: 'm2',
        ...extra,
      },
    ],
  ]);

describe('session', () => {
  it('sends visitors without an Account session to the sign-in page', async () => {
    fake.signedIn = false;
    renderApp(fake, '/c/x?y=1');
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith(expect.stringMatching(/^\/signin\?next=/)),
    );
  });

  it('exchanges the Account token for an assistant token and renews it after a 401', async () => {
    let first = true;
    fake.on('GET /assistant-api/v1/assistant/conversations', () => {
      if (first) {
        first = false;
        return problem('token_expired', 401);
      }
      return json({ items: [conversation()], nextCursor: null });
    });
    renderApp(fake);
    expect(await screen.findByRole('link', { name: 'Trip plans' })).toBeTruthy();
    expect(fake.last('POST /v1/auth/service-token')!.body).toEqual({ audience: 'assistant' });
    expect(
      fake.last('GET /assistant-api/v1/assistant/conversations')!.headers.get('authorization'),
    ).toBe('Bearer assistant-token-2');
    expect(screen.getAllByText('1,200 of 100,000 tokens').length).toBeGreaterThan(0);
  });

  it('signs out and treats failures as signed out', async () => {
    renderApp(fake);
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/signin'));
    cleanup();
    fake.on('GET /v1/auth/session', () => {
      throw new TypeError('offline');
    });
    renderApp(fake);
    await waitFor(() => expect(assign).toHaveBeenCalledTimes(2));
    cleanup();
    fake = new FakeApi();
    fake.on('POST /v1/auth/service-token', () => problem('unauthenticated', 401));
    fake.on('POST /v1/auth/refresh', () => problem('no_session', 401));
    renderApp(fake);
    await waitFor(() => expect(assign).toHaveBeenCalledTimes(3));
  });
});

describe('chat', () => {
  it('streams an answer into a new conversation and opens it', async () => {
    let stored: unknown[] = [];
    fake.on('POST /assistant-api/v1/assistant/chat', () => {
      stored = [
        message(),
        message({
          id: 'm2',
          role: 'assistant',
          content: 'Go to **Kraków**.',
          provider: 'ollama',
          model: MODEL.model,
          finishReason: 'stop',
        }),
      ];
      return answer(['Go to ', '**Kraków**.']);
    });
    fake.on('GET /assistant-api/v1/assistant/conversations/{id}', () =>
      json({ ...conversation(), messages: stored }),
    );
    const { router } = renderApp(fake);
    expect(await screen.findByText(/Ask anything/)).toBeTruthy();
    await screen.findByRole('option', { name: MODEL.label });
    await userEvent.selectOptions(await screen.findByLabelText('Model'), MODEL.id);
    await userEvent.type(screen.getByLabelText('Message'), 'Where should we go?{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe(`/c/${CONVERSATION}`));
    expect(await screen.findByRole('heading', { name: 'Trip plans', level: 1 })).toBeTruthy();
    expect((await screen.findByText('Kraków')).tagName).toBe('STRONG');
    expect(fake.last('POST /assistant-api/v1/assistant/chat')!.body).toEqual({
      message: 'Where should we go?',
      model: MODEL.id,
    });
  });

  it('continues a conversation, stops a running answer and reports fallbacks', async () => {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => (release = resolve));
    fake.on('GET /assistant-api/v1/assistant/conversations/{id}', () =>
      json({
        ...conversation(),
        messages: [message(), message({ id: 'a1', role: 'assistant', content: 'Somewhere warm.' })],
      }),
    );
    fake.on('POST /assistant-api/v1/assistant/chat', (request) =>
      sse(
        [
          ['meta', { provider: 'openai', model: 'gpt', attempt: 0, conversationId: CONVERSATION }],
          [
            'meta',
            { provider: 'ollama', model: 'local-model', attempt: 1, conversationId: CONVERSATION },
          ],
          ['delta', { text: 'Partial answer' }],
          ['done', { finishReason: 'stop', usage: { inputTokens: 1, outputTokens: 1 } }],
        ],
        { hold, signal: request.signal },
      ),
    );
    renderApp(fake, `/c/${CONVERSATION}`);
    expect(await screen.findByText('Somewhere warm.')).toBeTruthy();
    await userEvent.type(screen.getByLabelText('Message'), 'Any other idea?');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('Partial answer')).toBeTruthy();
    expect(screen.getByText(/Answered by local-model/)).toBeTruthy();
    expect(fake.last('POST /assistant-api/v1/assistant/chat')!.body).toMatchObject({
      conversationId: CONVERSATION,
    });
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(await screen.findByText('Stopped.')).toBeTruthy();
    expect(fake.last('POST /assistant-api/v1/assistant/chat')!.signal.aborted).toBe(true);
    release();
  });

  it('shows stream errors and request errors, and keeps the draft when nothing was sent', async () => {
    fake.on('POST /assistant-api/v1/assistant/chat', () =>
      sse([
        ['meta', { provider: 'ollama', model: 'm', attempt: 0, conversationId: CONVERSATION }],
        ['error', { code: 'provider_timeout', title: 'Timeout', retryable: true }],
      ]),
    );
    fake.on('GET /assistant-api/v1/assistant/conversations/{id}', () =>
      json({
        ...conversation(),
        messages: [
          message(),
          message({ id: 'a1', role: 'assistant', content: '', finishReason: 'error' }),
        ],
      }),
    );
    const { router } = renderApp(fake);
    await userEvent.type(await screen.findByLabelText('Message'), 'Hello{Enter}');
    expect(await screen.findByText('The model took too long to answer.')).toBeTruthy();
    await waitFor(() => expect(router.state.location.pathname).toBe(`/c/${CONVERSATION}`));
    cleanup();

    fake.on('POST /assistant-api/v1/assistant/chat', () =>
      problem('assistant_quota_exceeded', 429),
    );
    renderApp(fake);
    const field = await screen.findByLabelText('Message');
    await userEvent.type(field, 'Hello{Enter}');
    expect(await screen.findByText(/used this month’s allowance/)).toBeTruthy();
    expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe('Hello');
    await userEvent.type(screen.getByLabelText('Message'), '{Shift>}{Enter}{/Shift}');
    // One request in each render; Shift+Enter adds a line instead of sending.
    expect(fake.requests.filter((r) => r.path.endsWith('/chat'))).toHaveLength(2);
  });

  it('renames and deletes a conversation', async () => {
    let title = 'Trip plans';
    fake.on('GET /assistant-api/v1/assistant/conversations/{id}', () =>
      json({ ...conversation({ title }), messages: [] }),
    );
    fake.on('PATCH /assistant-api/v1/assistant/conversations/{id}', async (request) => {
      const body = (await request.json()) as { title: string };
      if (body.title === 'x'.repeat(3))
        return problem('validation_failed', 422, {
          errors: [{ pointer: '/title', detail: 'Too short' }],
        });
      title = body.title;
      return json(conversation({ title }));
    });
    fake.on(
      'DELETE /assistant-api/v1/assistant/conversations/{id}',
      () => new Response(null, { status: 204 }),
    );
    const { router } = renderApp(fake, `/c/${CONVERSATION}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Rename' }));
    const dialog = await screen.findByRole('dialog');
    const field = within(dialog).getByLabelText(/Title/);
    await userEvent.clear(field);
    await userEvent.type(field, 'xxx');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText('Too short')).toBeTruthy();
    await userEvent.clear(field);
    await userEvent.type(field, 'Summer');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('heading', { name: 'Summer', level: 1 })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Delete conversation' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('shows an error with retry when a conversation cannot be loaded', async () => {
    let fail = true;
    fake.on('GET /assistant-api/v1/assistant/conversations/{id}', () =>
      fail
        ? problem('not_found', 404, { detail: 'Conversation does not exist' })
        : json({ ...conversation(), messages: [] }),
    );
    renderApp(fake, `/c/${CONVERSATION}`);
    expect(await screen.findByText('Conversation does not exist')).toBeTruthy();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Trip plans', level: 1 })).toBeTruthy();
  });
});
