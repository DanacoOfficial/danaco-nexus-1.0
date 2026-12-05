// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/assistant-panel.stories.tsx
// Responsibility:   Implements assistant-panel.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { AssistantPanel, type AssistantMessage } from './assistant-panel.js';

const labels = {
  title: 'Nexus',
  log: 'Rozmowa z Nexusem',
  composer: 'Wiadomość do Nexusa',
  placeholder: 'Zapytaj o tę wiadomość',
  send: 'Wyślij',
  stop: 'Zatrzymaj',
  empty: 'Zapytaj o wiadomość, wątek albo terminy. Nexus widzi tylko Twoją pocztę.',
  suggestions: 'Propozycje pytań',
  you: 'Ty',
  assistant: 'Nexus',
  retry: 'Spróbuj ponownie',
};

const conversation: AssistantMessage[] = [
  { id: 'm1', role: 'user', text: 'Streść ten wątek w trzech zdaniach.' },
  {
    id: 'm2',
    role: 'assistant',
    text: 'Anna prosi o uwagi do harmonogramu do piątku. Jan zaproponował przesunięcie odbioru na wtorek. Czeka na Twoją decyzję w sprawie terminu.',
  },
];

const meta = {
  title: 'Web/AssistantPanel',
  component: AssistantPanel,
  parameters: { layout: 'fullscreen' },
  args: {
    messages: [],
    labels,
    onSend: fn(),
    suggestions: ['Streść wątek', 'Wypisz terminy', 'Zaproponuj odpowiedź'],
  },
} satisfies Meta<typeof AssistantPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

function Chat({ onSend }: { onSend: (text: string) => void }) {
  const [messages, setMessages] = useState<readonly AssistantMessage[]>([]);
  return (
    <div style={{ height: 460 }}>
      <AssistantPanel
        messages={messages}
        labels={labels}
        suggestions={['Streść wątek', 'Wypisz terminy']}
        onSend={(text) => {
          onSend(text);
          setMessages([...messages, { id: String(messages.length), role: 'user', text }]);
        }}
      />
    </div>
  );
}

export const Empty: Story = {
  render: (args) => <Chat onSend={args.onSend} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Streść wątek' }));
    await expect(args.onSend).toHaveBeenCalledWith('Streść wątek');
    await userEvent.type(
      canvas.getByRole('textbox', { name: 'Wiadomość do Nexusa' }),
      'Co z terminem?{Enter}',
    );
    await expect(args.onSend).toHaveBeenLastCalledWith('Co z terminem?');
  },
};

export const Conversation: Story = { args: { messages: conversation } };

export const Streaming: Story = {
  args: {
    messages: [
      ...conversation,
      { id: 'm3', role: 'user', text: 'Zaproponuj odpowiedź.' },
      {
        id: 'm4',
        role: 'assistant',
        text: 'Dziękuję za harmonogram. Proponuję odbiór we wtorek o',
        streaming: true,
      },
    ],
    busy: true,
    onStop: fn(),
  },
};

export const Failed: Story = {
  args: {
    messages: conversation,
    error: 'Nie udało się uzyskać odpowiedzi. Twoja poczta jest bezpieczna; spróbuj za chwilę.',
    onRetry: fn(),
  },
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <div style={{ height: 460 }}>
        <AssistantPanel {...args} messages={conversation} />
      </div>
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
