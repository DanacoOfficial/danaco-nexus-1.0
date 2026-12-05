// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/message-list-pane/message-list-pane.tsx
// Responsibility:   Implements message-list-pane.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Chip,
  EmptyState,
  Input,
  MessageList,
  type MessageSummary,
  Select,
  SkeletonList,
  Toolbar,
  ToolbarButton,
} from '@nexus-mail/design-system/web';

import {
  type BulkAction,
  type FolderEntry,
  folderLabelKey,
  moveTargets,
  SEARCH_HELP,
  uiLabels,
} from '@nexus-mail/client-core';
import type { Email } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { FailureView } from '../state-views.js';
import type { MessageListState } from '@nexus-mail/client-core/react';
import { MESSAGE_DRAG_TYPE } from '../folder-list/folder-list.js';
import './message-list-pane.css';

export interface MessageListPaneProps {
  state: MessageListState;
  folders: readonly FolderEntry[];
  search: string;
  unreadOnly: boolean;
  activeId: string | null;
  /** The selected rows; the mail screen holds them so keyboard shortcuts can act on them. */
  selection: ReadonlySet<string>;
  onSelection: (selection: Set<string>) => void;
  onSearch: (text: string) => void;
  onUnreadOnly: (value: boolean) => void;
  onOpen: (email: Email) => void;
  onLoadMore: () => void;
  onRetry: () => void;
  onBulk: (action: BulkAction, ids: readonly string[]) => void;
  onMove: (ids: readonly string[], folderId: string) => void;
  /** Tools for the selected messages (categories, snoozing, follow-up), shown next to the bulk actions. */
  selectionTools?: (ids: readonly string[]) => ReactNode;
}

const SEARCH_DELAY_MS = 350;

function summary(email: Email): MessageSummary {
  return {
    id: email.id,
    threadId: email.threadId,
    from: email.from,
    subject: email.subject,
    preview: email.preview,
    receivedAt: email.receivedAt,
    keywords: email.keywords,
    hasAttachment: email.hasAttachment,
  };
}

export function MessageListPane(props: MessageListPaneProps) {
  const { translator } = useApp();
  const t = translator.t;
  const { state, search } = props;
  const [typed, setTyped] = useState(search);
  const { selection, onSelection: setSelection } = props;
  const labels = useMemo(() => uiLabels(translator).messageList, [translator]);
  const rows = useMemo(() => state.items.map(summary), [state.items]);

  useEffect(() => {
    if (typed === search) return;
    const timer = setTimeout(() => {
      props.onSearch(typed);
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [typed, search, props]);

  useEffect(() => {
    // Rows that left the list (moved, deleted) cannot stay selected.
    const present = new Set(state.items.map((email) => email.id));
    const kept = new Set([...selection].filter((id) => present.has(id)));
    if (kept.size !== selection.size) setSelection(kept);
    // Only a change of the rows matters here; the selection itself is what this settles.
  }, [state.items]);

  const ids = [...selection];
  const bulk = (action: BulkAction) => () => {
    props.onBulk(action, ids);
    setSelection(new Set());
  };
  const targets = moveTargets(props.folders, []).map((entry) => ({
    value: entry.id,
    label: folderLabelKey(entry.role) ? t(folderLabelKey(entry.role) ?? 'folders.inbox') : entry.name,
  }));

  return (
    <section className="message-list-pane" aria-label={t('mail.list')}>
      <header className="message-list-pane-header">
        <Input
          label={t('mail.search')}
          type="search"
          value={typed}
          placeholder={t('mail.searchPlaceholder')}
          onChange={(event) => {
            setTyped(event.target.value);
          }}
        />
        <Chip selected={props.unreadOnly} onSelectedChange={props.onUnreadOnly}>
          {t('mail.unreadOnly')}
        </Chip>
        <details>
          <summary>{t('search.syntax')}</summary>
          <ul>
            {SEARCH_HELP.map(([example, meaning]) => (
              <li key={example}>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setTyped(example);
                  }}
                >
                  {example}
                </Button>{' '}
                {t(meaning)}
              </li>
            ))}
          </ul>
        </details>
      </header>
      {ids.length > 0 ? (
        <div className="message-list-pane-bulk">
          <span role="status">{t('mail.selectedCount', { count: ids.length })}</span>
          <Toolbar label={t('mail.moreActions')}>
            <ToolbarButton onClick={bulk('read')}>{t('mail.markRead')}</ToolbarButton>
            <ToolbarButton onClick={bulk('unread')}>{t('mail.markUnread')}</ToolbarButton>
            <ToolbarButton onClick={bulk('star')}>{t('mail.star')}</ToolbarButton>
            <ToolbarButton onClick={bulk('archive')}>{t('actions.archive')}</ToolbarButton>
            <ToolbarButton onClick={bulk('spam')}>{t('mail.reportSpam')}</ToolbarButton>
            <ToolbarButton onClick={bulk('delete')}>{t('actions.delete')}</ToolbarButton>
          </Toolbar>
          <Select
            label={t('mail.moveTo')}
            options={targets}
            value=""
            placeholder={t('mail.moveTo')}
            onChange={(event) => {
              props.onMove(ids, event.target.value);
              setSelection(new Set());
            }}
          />
          <Button
            variant="ghost"
            onClick={() => {
              setSelection(new Set());
            }}
          >
            {t('mail.clearSelection')}
          </Button>
          {props.selectionTools?.(ids)}
        </div>
      ) : null}
      <div className="message-list-pane-body">
        {state.error && rows.length === 0 ? (
          <FailureView error={state.error} onRetry={props.onRetry} />
        ) : state.loading && rows.length === 0 ? (
          <SkeletonList label={t('states.loading')} />
        ) : rows.length === 0 ? (
          <EmptyState
            title={search || props.unreadOnly ? t('mail.noResults') : t('mail.emptyTitle')}
            {...(search || props.unreadOnly ? {} : { description: t('mail.emptyDescription') })}
          />
        ) : (
          <MessageList
            messages={rows}
            selected={selection}
            active={props.activeId}
            now={new Date()}
            locale={translator.locale}
            labels={labels}
            onOpen={(id) => {
              const email = state.items.find((entry) => entry.id === id);
              if (email) props.onOpen(email);
            }}
            onSelectionChange={setSelection}
            onDragStart={(dragged, event) => {
              event.dataTransfer.setData(MESSAGE_DRAG_TYPE, JSON.stringify(dragged));
              event.dataTransfer.effectAllowed = 'move';
            }}
            onEndReached={props.onLoadMore}
          />
        )}
      </div>
      {state.error && rows.length > 0 ? (
        <p className="message-list-pane-problem" role="alert">
          {t(state.error.key, state.error.params)}
        </p>
      ) : null}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
