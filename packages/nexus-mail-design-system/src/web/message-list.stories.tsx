// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/message-list.stories.tsx
// Responsibility:   Implements message-list.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import {
  MessageList,
  type MessageListLabels,
  type MessageListProps,
  type MessageSummary,
} from './message-list.js';

const NOW = new Date('2026-09-30T12:00:00Z');

const LABELS: MessageListLabels = {
  list: 'Wiadomości',
  noSubject: '(bez tematu)',
  unread: 'Nieprzeczytana',
  flagged: 'Oznaczona',
  attachment: 'Załącznik',
  empty: 'Brak wiadomości',
};

const SENDERS = [
  { name: 'Anna Kowalska', email: 'anna@example.com' },
  { name: 'Jan Nowak', email: 'jan@example.com' },
  { name: null, email: 'noreply@example.com' },
  { name: 'Zofia Wiśniewska', email: 'zofia@example.com' },
] as const;

const SUBJECTS = [
  'Plan wydania',
  'Faktura za wrzesień',
  '',
  'Spotkanie zespołu',
  'Raport tygodniowy',
] as const;

/** Deterministic sample messages: every fourth is unread, every seventh flagged, every fifth with an attachment. */
function sampleMessages(count: number): MessageSummary[] {
  return Array.from({ length: count }, (_, index) => {
    const sender = SENDERS[index % SENDERS.length] ?? SENDERS[0];
    const keywords: Record<string, true> = {};
    if (index % 4 !== 0) keywords['$seen'] = true;
    if (index % 7 === 0) keywords['$flagged'] = true;
    return {
      id: `m${index}`,
      threadId: `t${Math.floor(index / 3)}`,
      from: [{ name: sender.name, email: sender.email }],
      subject: SUBJECTS[index % SUBJECTS.length] ?? null,
      preview: `Podgląd wiadomości numer ${index + 1}. Krótki fragment treści widoczny na liście.`,
      receivedAt: new Date(NOW.getTime() - index * 37 * 60_000).toISOString(),
      keywords,
      hasAttachment: index % 5 === 0,
      threadSize: index % 6 === 0 ? 3 : 1,
    };
  });
}

type ListArgs = Pick<MessageListProps, 'messages'>;

function InteractiveList({ messages }: ListArgs) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<string | null>(null);
  return (
    <div style={{ height: 560, maxWidth: 520, border: '1px solid var(--nm-theme-border-default)' }}>
      <MessageList
        messages={messages}
        selected={selected}
        active={active}
        now={NOW}
        locale="pl-PL"
        labels={LABELS}
        onOpen={setActive}
        onSelectionChange={setSelected}
      />
    </div>
  );
}

const meta = {
  title: 'Web/MessageList',
  component: InteractiveList,
  args: { messages: [] },
} satisfies Meta<typeof InteractiveList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { messages: [] } };

export const FewMessages: Story = { args: { messages: sampleMessages(8) } };

/** Only the visible rows are in the DOM; scrolling 10 000 rows stays smooth. */
export const TenThousandMessages: Story = { args: { messages: sampleMessages(10_000) } };

export const UnreadAndFlagged: Story = {
  args: {
    messages: sampleMessages(12).map((message, index) => ({
      ...message,
      keywords: index % 2 === 0 ? { $flagged: true } : { $seen: true },
    })),
  },
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
