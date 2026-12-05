// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/assistant-panel.tsx
// Responsibility:   Implements assistant-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { Button, IconButton } from './button.js';
import { Chip } from './chip.js';
import { cx } from './internal.js';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  /** True while the answer is still arriving. */
  streaming?: boolean;
}

export interface AssistantPanelLabels {
  title: string;
  /** Accessible name of the conversation log. */
  log: string;
  /** Accessible name of the message field. */
  composer: string;
  placeholder: string;
  send: string;
  stop: string;
  /** Shown when there are no messages. */
  empty: string;
  suggestions: string;
  you: string;
  assistant: string;
  retry: string;
}

export interface AssistantPanelProps {
  messages: readonly AssistantMessage[];
  suggestions?: readonly string[];
  /** True while the assistant is working on an answer. */
  busy?: boolean;
  /** User-facing explanation of a failed request; shown with a retry button. */
  error?: string;
  labels: AssistantPanelLabels;
  onSend: (text: string) => void;
  onStop?: () => void;
  onRetry?: () => void;
  onClose?: () => void;
  closeLabel?: string;
  className?: string;
}

/** Side panel for the assistant: conversation log, suggestions and a composer. Requests go through the callbacks. */
export function AssistantPanel({
  messages,
  suggestions = [],
  busy = false,
  error,
  labels,
  onSend,
  onStop,
  onRetry,
  onClose,
  closeLabel,
  className,
}: AssistantPanelProps) {
  const [draft, setDraft] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [messages.length, messages[messages.length - 1]?.text]);

  const send = () => {
    const text = draft.trim();
    if (!text || busy) return;
    onSend(text);
    setDraft('');
  };

  const keydown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  };

  return (
    <aside className={cx('nm-assistant', className)} aria-labelledby={titleId}>
      <header className="nm-assistant-header">
        <h2 className="nm-assistant-title" id={titleId}>
          {labels.title}
        </h2>
        {onClose && closeLabel ? (
          <IconButton label={closeLabel} size="sm" onClick={onClose}>
            ×
          </IconButton>
        ) : null}
      </header>
      <div
        ref={log}
        className="nm-assistant-log"
        role="log"
        aria-label={labels.log}
        aria-live="polite"
        aria-busy={busy}
      >
        {messages.length === 0 ? <p className="nm-assistant-empty">{labels.empty}</p> : null}
        {messages.map((message) => (
          <div
            key={message.id}
            className={cx('nm-assistant-message', `nm-assistant-${message.role}`)}
            data-streaming={message.streaming || undefined}
          >
            <span className="nm-sr-only">{message.role === 'user' ? labels.you : labels.assistant}: </span>
            <p className="nm-assistant-text">{message.text}</p>
          </div>
        ))}
        {error ? (
          <div className="nm-assistant-error" role="alert">
            <p>{error}</p>
            {onRetry ? (
              <Button size="sm" onClick={onRetry}>
                {labels.retry}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      {messages.length === 0 && suggestions.length > 0 ? (
        <div className="nm-assistant-suggestions" role="group" aria-label={labels.suggestions}>
          {suggestions.map((suggestion) => (
            <Chip
              key={suggestion}
              onClick={() => {
                onSend(suggestion);
              }}
            >
              {suggestion}
            </Chip>
          ))}
        </div>
      ) : null}
      <div className="nm-assistant-composer">
        <textarea
          className="nm-assistant-input"
          aria-label={labels.composer}
          placeholder={labels.placeholder}
          rows={2}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
          onKeyDown={keydown}
        />
        {busy && onStop ? (
          <Button variant="secondary" onClick={onStop}>
            {labels.stop}
          </Button>
        ) : (
          <Button variant="primary" disabled={!draft.trim() || busy} onClick={send}>
            {labels.send}
          </Button>
        )}
      </div>
    </aside>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
