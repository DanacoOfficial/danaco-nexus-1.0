// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/message-list.tsx
// Responsibility:   Implements message-list.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { useVirtualizer } from '@tanstack/react-virtual';
import { type KeyboardEvent, type MouseEvent, useCallback, useRef } from 'react';
import { Avatar } from './avatar.js';
import { listDate, personLabel } from './format.js';

export interface MessageSummary {
  id: string;
  threadId: string;
  from: { name: string | null; email: string }[] | null;
  subject: string | null;
  preview: string;
  receivedAt: string;
  keywords: Record<string, true>;
  hasAttachment: boolean;
  /** Messages in the conversation when the list shows threads. */
  threadSize?: number;
}

export interface MessageListLabels {
  list: string;
  noSubject: string;
  unread: string;
  flagged: string;
  attachment: string;
  empty: string;
}

export interface MessageListProps {
  messages: readonly MessageSummary[];
  selected: ReadonlySet<string>;
  active: string | null;
  now: Date;
  locale: string;
  labels: MessageListLabels;
  onOpen: (id: string) => void;
  onSelectionChange: (selection: Set<string>) => void;
  /** Called when fewer than `threshold` rows remain below the viewport (paging). */
  onEndReached?: () => void;
  onDragStart?: (ids: string[], event: React.DragEvent) => void;
  rowHeight?: number;
}

/** Range selection between the anchor and a row, in list order. */
export function rangeSelection(order: readonly string[], anchor: string | null, target: string): Set<string> {
  const end = order.indexOf(target);
  const start = anchor === null ? end : order.indexOf(anchor);
  if (start < 0 || end < 0) return new Set([target]);
  const [from, to] = start <= end ? [start, end] : [end, start];
  return new Set(order.slice(from, to + 1));
}

/**
 * Message list with virtual scrolling (only visible rows are in the DOM, so 10 000 messages scroll
 * as smoothly as 10), single, toggle (Ctrl/⌘) and range (Shift) selection, keyboard navigation
 * (↑/↓, j/k, Home/End, Enter, x to select) and drag of the selection onto folders.
 */
export function MessageList(props: MessageListProps) {
  const { messages, selected, active, labels, onOpen, onSelectionChange } = props;
  const parent = useRef<HTMLDivElement>(null);
  const anchor = useRef<string | null>(null);
  const rowHeight = props.rowHeight ?? 72;
  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => parent.current,
    estimateSize: () => rowHeight,
    overscan: 8,
    initialRect: { width: 480, height: 800 },
  });
  const order = messages.map((message) => message.id);
  const items = virtualizer.getVirtualItems();
  const last = items[items.length - 1];
  if (last && props.onEndReached && last.index >= messages.length - 10) props.onEndReached();

  const click = useCallback(
    (id: string, event: MouseEvent) => {
      if (event.shiftKey) {
        onSelectionChange(rangeSelection(order, anchor.current, id));
        return;
      }
      anchor.current = id;
      if (event.ctrlKey || event.metaKey) {
        const next = new Set(selected);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        onSelectionChange(next);
        return;
      }
      onSelectionChange(new Set([id]));
      onOpen(id);
    },
    [onOpen, onSelectionChange, order, selected],
  );

  const keyDown = (event: KeyboardEvent) => {
    const index = active === null ? -1 : order.indexOf(active);
    const move = (target: number) => {
      const id = order[Math.max(0, Math.min(order.length - 1, target))];
      if (id === undefined) return;
      event.preventDefault();
      anchor.current = id;
      virtualizer.scrollToIndex(order.indexOf(id));
      if (event.shiftKey) onSelectionChange(rangeSelection(order, active, id));
      else onSelectionChange(new Set([id]));
      onOpen(id);
    };
    switch (event.key) {
      case 'ArrowDown':
      case 'j':
        move(index + 1);
        break;
      case 'ArrowUp':
      case 'k':
        move(index - 1);
        break;
      case 'Home':
        move(0);
        break;
      case 'End':
        move(order.length - 1);
        break;
      case 'x':
        if (active !== null) {
          event.preventDefault();
          const next = new Set(selected);
          if (next.has(active)) next.delete(active);
          else next.add(active);
          onSelectionChange(next);
        }
        break;
      default:
        break;
    }
  };

  if (messages.length === 0) {
    return (
      <div className="nm-list nm-list-empty" role="status">
        {labels.empty}
      </div>
    );
  }

  return (
    <div
      ref={parent}
      className="nm-list"
      role="listbox"
      aria-label={labels.list}
      aria-multiselectable="true"
      aria-activedescendant={active ? `message-${active}` : undefined}
      tabIndex={0}
      onKeyDown={keyDown}
    >
      <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
        {items.map((item) => {
          const message = messages[item.index];
          if (!message) return null;
          const unread = !message.keywords['$seen'];
          const flagged = Boolean(message.keywords['$flagged']);
          const sender = message.from?.[0];
          return (
            <div
              key={message.id}
              id={`message-${message.id}`}
              role="option"
              aria-selected={selected.has(message.id)}
              data-unread={unread || undefined}
              data-active={message.id === active || undefined}
              className="nm-row"
              draggable={Boolean(props.onDragStart)}
              onDragStart={(event) => {
                const ids = selected.has(message.id) ? [...selected] : [message.id];
                props.onDragStart?.(ids, event);
              }}
              onClick={(event) => {
                click(message.id, event);
              }}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: item.size,
                transform: `translateY(${item.start}px)`,
              }}
            >
              <Avatar name={sender?.name ?? null} email={sender?.email ?? '?'} size={36} />
              <div className="nm-row-body">
                <div className="nm-row-line">
                  <span className="nm-row-sender">{personLabel(sender)}</span>
                  {message.threadSize && message.threadSize > 1 ? (
                    <span className="nm-row-count">{message.threadSize}</span>
                  ) : null}
                  <time className="nm-row-date" dateTime={message.receivedAt}>
                    {listDate(message.receivedAt, props.now, props.locale)}
                  </time>
                </div>
                <div className="nm-row-line">
                  <span className="nm-row-subject">{message.subject?.trim() || labels.noSubject}</span>
                  {message.hasAttachment ? (
                    <span className="nm-icon" role="img" aria-label={labels.attachment}>
                      📎
                    </span>
                  ) : null}
                  {flagged ? (
                    <span className="nm-icon nm-flag" role="img" aria-label={labels.flagged}>
                      ⚑
                    </span>
                  ) : null}
                  {unread ? <span className="nm-sr-only">{labels.unread}</span> : null}
                </div>
                <div className="nm-row-preview">{message.preview}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
