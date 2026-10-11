import { useCallback, useMemo, useRef, useState } from 'react';
import { AssistantPanel, type AssistantMessage, Button } from '@nexus-mail/design-system/web';

import {
  assistantMail,
  type AssistantTask,
  describeError,
  type MessageView,
  type ProposedAction,
  runAssistant,
  uiLabels,
} from '@nexus-mail/client-core';
import { useApp } from '../../app-context.js';
import { auth, endpoints, http } from '../../runtime.js';
import './assistant-sidebar.css';

export interface AssistantSidebarProps {
  /** The message the person has open; the assistant sees only this one and only when asked. */
  message: MessageView | null;
  onClose: () => void;
}

let counter = 0;
const nextId = () => `m${String((counter += 1))}`;

export function AssistantSidebar({ message, onClose }: AssistantSidebarProps) {
  const { translator, openCompose, signedOut } = useApp();
  const t = translator.t;
  const labels = useMemo(() => uiLabels(translator).assistant, [translator]);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actions, setActions] = useState<ProposedAction[]>([]);
  const abort = useRef<AbortController | null>(null);
  const last = useRef<{ task: AssistantTask; question: string | undefined } | null>(null);

  const ask = useCallback(
    async (task: AssistantTask, question?: string) => {
      if (!message) {
        setError(t('assistant.openMessageFirst'));
        return;
      }
      last.current = { task, question };
      const assistantId = nextId();
      setError(null);
      setActions([]);
      setBusy(true);
      if (question) setMessages((current) => [...current, { id: nextId(), role: 'user', text: question }]);
      setMessages((current) => [
        ...current,
        { id: assistantId, role: 'assistant', text: '', streaming: true },
      ]);
      const controller = new AbortController();
      abort.current = controller;
      try {
        await runAssistant(
          { url: endpoints.assistantUrl, token: () => auth.accessToken(), fetch: http },
          task,
          [assistantMail(message)],
          question,
          (event) => {
            if (event.type === 'text') {
              setMessages((current) =>
                current.map((entry) =>
                  entry.id === assistantId ? { ...entry, text: entry.text + event.text } : entry,
                ),
              );
            } else if (event.type === 'actions') {
              setActions(event.actions);
            } else if (event.type === 'done') {
              setMessages((current) =>
                current.map((entry) =>
                  entry.id === assistantId
                    ? { ...entry, text: event.text || entry.text, streaming: false }
                    : entry,
                ),
              );
            }
          },
          controller.signal,
        );
      } catch (failure) {
        const human = describeError(failure);
        if (human.signIn) signedOut();
        setError(t(human.key, human.params));
      } finally {
        setMessages((current) =>
          current.map((entry) => (entry.id === assistantId ? { ...entry, streaming: false } : entry)),
        );
        setBusy(false);
      }
    },
    [message, signedOut, t],
  );

  return (
    <aside className="assistant-sidebar">
      <div className="assistant-sidebar-quick">
        <Button size="sm" disabled={busy || !message} onClick={() => void ask('summarize')}>
          {t('assistant.summarize')}
        </Button>
        <Button size="sm" disabled={busy || !message} onClick={() => void ask('reply')}>
          {t('assistant.draftReply')}
        </Button>
        <Button size="sm" disabled={busy || !message} onClick={() => void ask('event')}>
          {t('assistant.findTime')}
        </Button>
      </div>
      <AssistantPanel
        className="assistant-sidebar-panel"
        messages={messages}
        busy={busy}
        {...(error ? { error } : {})}
        labels={labels}
        onSend={(text) => void ask('ask', text)}
        onStop={() => {
          abort.current?.abort();
        }}
        onRetry={() => {
          if (last.current) void ask(last.current.task, last.current.question);
        }}
        onClose={onClose}
        closeLabel={t('actions.close')}
      />
      {actions.length > 0 ? (
        <div className="assistant-sidebar-actions">
          <p className="assistant-sidebar-note">{t('assistant.confirmNote')}</p>
          {actions.map((action, index) => (
            <div key={index} className="assistant-sidebar-action">
              {action.type === 'draft_reply' ? (
                <>
                  <strong>{t('assistant.actionReply')}</strong>
                  <p>{action.subject}</p>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      openCompose({
                        kind: 'fields',
                        fields: { to: action.to.join(', '), subject: action.subject, text: action.body },
                      });
                    }}
                  >
                    {t('assistant.apply')}
                  </Button>
                </>
              ) : (
                <>
                  <strong>{t('assistant.actionEvent')}</strong>
                  <p>
                    {action.title} · {translator.formatDate(action.start, 'dateTime')}
                  </p>
                </>
              )}
              <Button
                size="sm"
                onClick={() => {
                  setActions((current) => current.filter((_, position) => position !== index));
                }}
              >
                {t('assistant.dismiss')}
              </Button>
            </div>
          ))}
        </div>
      ) : null}
    </aside>
  );
}
