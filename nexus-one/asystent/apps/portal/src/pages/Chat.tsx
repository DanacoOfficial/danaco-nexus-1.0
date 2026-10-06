import { Button, Dialog, Select, Spinner, TextField } from '@nexus/react';
import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { answerEvents, call } from '../api/client';
import { useI18n } from '../i18n';
import { Markdown } from '../Markdown';
import { useApi } from '../session';
import { answerError, useAnswer } from '../stream';
import { ErrorMessage, Loadable, PageTitle, useAction, useLoad, useProblemMessage } from '../ui';
import { useLayout } from './Layout';

interface Bubble {
  key: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  finishReason?: string | null;
}

function MessageBubble({ bubble, streaming }: { bubble: Bubble; streaming?: boolean }) {
  const { t } = useI18n();
  const mine = bubble.role === 'user';
  return (
    <li className={`flex flex-col gap-1 ${mine ? 'items-end' : 'items-start'}`}>
      <span className="text-xs font-semibold text-fg-muted">
        {mine ? t('chat.you') : t('chat.assistant')}
      </span>
      <div
        className={`nx-card max-w-full ${mine ? 'bg-bg-subtle whitespace-pre-wrap' : ''}`}
        aria-busy={streaming ? true : undefined}
      >
        {mine ? bubble.content : <Markdown text={bubble.content} />}
        {bubble.finishReason === 'aborted' ? (
          <p className="text-sm text-fg-muted">{t('chat.stopped')}</p>
        ) : null}
      </div>
    </li>
  );
}

export function Chat() {
  const { t } = useI18n();
  const api = useApi();
  const navigate = useNavigate();
  const { refresh } = useLayout();
  const { conversationId } = useParams();
  const problem = useProblemMessage();
  const answer = useAnswer();
  const [draft, setDraft] = useState('');
  const [model, setModel] = useState('');
  const [pending, setPending] = useState<{ baseline: number; message: string }>();
  const [renaming, setRenaming] = useState<string>();

  const models = useLoad(() => call(api.client.GET('/v1/assistant/models')), [api]);
  const conversation = useLoad(
    () =>
      conversationId
        ? call(
            api.client.GET('/v1/assistant/conversations/{id}', {
              params: { path: { id: conversationId } },
            }),
          )
        : Promise.resolve(undefined),
    [api, conversationId],
  );
  const loaded = conversation.state.status === 'ready' ? conversation.state.data : undefined;
  const stored = loaded?.messages ?? [];

  // The streamed answer gives way to the stored messages once they include it.
  const active =
    pending && !(answer.state.status !== 'streaming' && stored.length >= pending.baseline + 2)
      ? pending
      : undefined;

  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    const message = draft.trim();
    if (!message || answer.state.status === 'streaming') return;
    setDraft('');
    setPending({ baseline: stored.length, message });
    const result = await answer.start((signal) =>
      answerEvents(
        api.client.POST('/v1/assistant/chat', {
          body: {
            message,
            ...(conversationId ? { conversationId } : {}),
            ...(model ? { model } : {}),
          },
          parseAs: 'stream',
          signal,
        }),
      ),
    );
    refresh();
    if (!result.conversationId) {
      setPending(undefined);
      setDraft(message);
    } else if (!conversationId) {
      void navigate(`/c/${result.conversationId}`, { replace: true });
    } else {
      conversation.reload();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement & HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  };

  const remove = useAction(async () => {
    await call(
      api.client.DELETE('/v1/assistant/conversations/{id}', {
        params: { path: { id: conversationId! } },
      }),
    );
    refresh();
    void navigate('/', { replace: true });
  });
  const rename = useAction(async (title: string) => {
    await call(
      api.client.PATCH('/v1/assistant/conversations/{id}', {
        params: { path: { id: conversationId! } },
        body: { title },
      }),
    );
    setRenaming(undefined);
    conversation.reload();
    refresh();
  });

  // Failed answers are stored empty; the failure itself is shown as an alert.
  const bubbles: Bubble[] = stored
    .filter((message) => message.content)
    .map((message) => ({ key: message.id, ...message }));
  if (active) {
    bubbles.push({ key: 'pending-user', role: 'user', content: active.message });
  }
  const streaming = answer.state.status === 'streaming';
  const failure = answer.state.status === 'failed' ? problem(answerError(answer.state)) : undefined;

  const options = [
    { value: '', label: t('chat.defaultModel') },
    ...(models.state.status === 'ready'
      ? models.state.data.items.map((item) => ({ value: item.id, label: item.label }))
      : []),
  ];

  const content = (
    <>
      {bubbles.length ? (
        <ol className="flex flex-col gap-4" aria-label={t('nav.history')}>
          {bubbles.map((bubble) => (
            <MessageBubble key={bubble.key} bubble={bubble} />
          ))}
          {active && (answer.state.text || streaming) ? (
            <MessageBubble
              streaming={streaming}
              bubble={{
                key: 'pending-answer',
                role: 'assistant',
                content: answer.state.text,
                finishReason: answer.state.status === 'stopped' ? 'aborted' : null,
              }}
            />
          ) : null}
        </ol>
      ) : (
        <p className="text-fg-muted">{t('chat.intro')}</p>
      )}
      {streaming && !answer.state.text ? <Spinner label={t('chat.generating')} /> : null}
      {answer.state.attempt > 0 && answer.state.model ? (
        <p className="text-sm text-fg-muted">{t('chat.fallback', { model: answer.state.model })}</p>
      ) : null}
      <ErrorMessage message={failure} />
      <form className="flex flex-col gap-3" onSubmit={(event) => void send(event)}>
        <TextField
          label={t('chat.message')}
          multiline
          value={draft}
          onValueChange={setDraft}
          onKeyDown={onKeyDown}
        />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-56">
            <Select
              label={t('chat.model')}
              value={model}
              options={options}
              onValueChange={setModel}
            />
          </div>
          {streaming ? (
            <Button variant="secondary" onClick={answer.stop}>
              {t('chat.stop')}
            </Button>
          ) : (
            <Button type="submit" variant="primary" disabled={!draft.trim()}>
              {t('chat.send')}
            </Button>
          )}
        </div>
      </form>
    </>
  );

  if (!conversationId) {
    return (
      <>
        <PageTitle>{t('chat.title')}</PageTitle>
        {content}
      </>
    );
  }

  // Right after a new chat opens its conversation, the previous (empty) result is still ready.
  const state = loaded ? conversation.state : ({ status: 'loading' } as const);
  const shown = conversation.state.status === 'error' ? conversation.state : state;
  return (
    <Loadable state={shown} reload={conversation.reload}>
      {(data) => (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <PageTitle>{data!.title}</PageTitle>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRenaming(data!.title)}>
                {t('chat.rename')}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                loading={remove.pending}
                onClick={() => void remove.run()}
              >
                {t('chat.delete')}
              </Button>
            </div>
          </div>
          <ErrorMessage message={remove.message} />
          {content}
          {renaming !== undefined ? (
            <Dialog
              open
              closeLabel={t('common.close')}
              heading={t('chat.rename')}
              onClose={() => setRenaming(undefined)}
            >
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void rename.run(renaming);
                }}
              >
                <TextField
                  label={t('chat.newTitle')}
                  value={renaming}
                  onValueChange={setRenaming}
                  error={rename.fieldError('/title')}
                  required
                />
                <ErrorMessage message={rename.fieldError('/title') ? undefined : rename.message} />
                <Button type="submit" variant="primary" loading={rename.pending}>
                  {t('common.save')}
                </Button>
              </form>
            </Dialog>
          ) : null}
        </>
      )}
    </Loadable>
  );
}
