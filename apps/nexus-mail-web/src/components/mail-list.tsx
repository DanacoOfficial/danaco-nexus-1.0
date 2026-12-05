// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/mail-list.tsx
// Responsibility:   Implements mail-list.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { categoriesOf, dueDates, isOverdue, localDate, PINNED_KEYWORD } from '@nexus-mail/domain';
import { Avatar, listDate, personLabel, rangeSelection } from '@nexus-mail/design-system/web';
import type { Category, Density, Email } from '@nexus-mail/jmap-client';
import { useVirtualizer } from '@tanstack/react-virtual';
import { type DragEvent, type KeyboardEvent, type MouseEvent, useRef } from 'react';
import { CategoryChip } from './category-chip';
import { Icon } from './icons';

export interface MailListLabels {
  list: string;
  noSubject: string;
  unread: string;
  flagged: string;
  pinned: string;
  attachment: string;
  empty: string;
  due: string;
  overdue: string;
}

export interface MailListProps {
  messages: readonly Email[];
  selected: ReadonlySet<string>;
  active: string | null;
  now: Date;
  locale: string;
  labels: MailListLabels;
  categories: readonly Category[];
  density: Density;
  /** Clicking a row toggles its selection instead of opening it (touch screens, "select" mode). */
  selectMode: boolean;
  onOpen: (id: string) => void;
  onSelectionChange: (selection: Set<string>) => void;
  onEndReached?: () => void;
  onDragStart?: (ids: string[], event: DragEvent) => void;
}

/**
 * Virtualised message list: only visible rows are in the DOM. Click opens, Ctrl/⌘ toggles,
 * Shift selects a range; arrows, Home, End and Space work from the keyboard. Pinned messages,
 * categories, follow-up dates and flags are shown on the row.
 */
export function MailList(props: MailListProps) {
  const { messages, selected, active, labels, density, onOpen, onSelectionChange } = props;
  const parent = useRef<HTMLDivElement>(null);
  const anchor = useRef<string | null>(null);
  const compact = density === 'compact';
  const rowHeight = compact ? 52 : 76;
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
  const today = localDate(props.now);

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  };

  const click = (id: string, event: MouseEvent) => {
    if (event.shiftKey) {
      onSelectionChange(rangeSelection(order, anchor.current, id));
      return;
    }
    anchor.current = id;
    if (event.ctrlKey || event.metaKey || props.selectMode) {
      toggle(id);
      return;
    }
    onSelectionChange(new Set([id]));
    onOpen(id);
  };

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
    if (event.key === 'ArrowDown') move(index + 1);
    else if (event.key === 'ArrowUp') move(index - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(order.length - 1);
    else if (event.key === ' ' && active !== null) {
      event.preventDefault();
      toggle(active);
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
      id="nm-message-list"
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
          const pinned = Boolean(message.keywords[PINNED_KEYWORD]);
          const due = dueDates(message.keywords)[0];
          const sender = message.from?.[0];
          const tags = categoriesOf(message.keywords, props.categories);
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
                transform: `translateY(${String(item.start)}px)`,
              }}
            >
              {compact ? null : <Avatar name={sender?.name ?? null} email={sender?.email ?? '?'} size={36} />}
              <div className="nm-row-body">
                <div className="nm-row-line">
                  <span className="nm-row-sender">{personLabel(sender)}</span>
                  <time className="nm-row-date" dateTime={message.receivedAt}>
                    {listDate(message.receivedAt, props.now, props.locale)}
                  </time>
                </div>
                <div className="nm-row-line">
                  <span className="nm-row-subject">{message.subject?.trim() || labels.noSubject}</span>
                  {pinned ? (
                    <span className="nm-icon" role="img" aria-label={labels.pinned}>
                      <Icon name="pin" />
                    </span>
                  ) : null}
                  {message.hasAttachment ? (
                    <span className="nm-icon" role="img" aria-label={labels.attachment}>
                      <Icon name="clip" />
                    </span>
                  ) : null}
                  {flagged ? (
                    <span className="nm-icon nm-flag" role="img" aria-label={labels.flagged}>
                      <Icon name="flag" />
                    </span>
                  ) : null}
                  {unread ? <span className="nm-sr-only">{labels.unread}</span> : null}
                </div>
                {tags.length > 0 || due ? (
                  <div className="nm-row-line flex-wrap">
                    {tags.map((category) => (
                      <CategoryChip key={category.id} category={category} />
                    ))}
                    {due ? (
                      <span className={`text-xs ${isOverdue(due, today) ? 'text-danger' : 'text-muted'}`}>
                        {isOverdue(due, today) ? labels.overdue : labels.due} {due}
                      </span>
                    ) : null}
                  </div>
                ) : compact ? null : (
                  <div className="nm-row-preview">{message.preview}</div>
                )}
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
