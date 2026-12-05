// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/task-list.stories.tsx
// Responsibility:   Implements task-list.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { TaskList, type TaskItem } from './task-list.js';

const labels = {
  list: 'Zadania',
  empty: 'Brak zadań. Dodaj pierwsze, aby zacząć.',
  overdue: 'Po terminie',
  highPriority: 'Pilne',
};

const initial: TaskItem[] = [
  { id: 't1', title: 'Odpowiedzieć na ofertę od Anny', done: false, dueLabel: 'dziś', priority: 'high' },
  {
    id: 't2',
    title: 'Przygotować fakturę za wrzesień',
    done: false,
    dueLabel: '8 paź',
    overdue: true,
    note: 'Dane od księgowości',
  },
  { id: 't3', title: 'Zamówić materiały na spotkanie', done: true, dueLabel: '5 paź' },
  { id: 't4', title: 'Zaktualizować harmonogram', done: false },
];

const meta = {
  title: 'Web/TaskList',
  component: TaskList,
  args: { tasks: initial, labels, onToggle: () => undefined },
} satisfies Meta<typeof TaskList>;

export default meta;
type Story = StoryObj<typeof meta>;

function Stateful({ withOpen = false }: { withOpen?: boolean }) {
  const [tasks, setTasks] = useState(initial);
  return (
    <TaskList
      tasks={tasks}
      labels={labels}
      onToggle={(id, done) => {
        setTasks(tasks.map((task) => (task.id === id ? { ...task, done } : task)));
      }}
      {...(withOpen ? { onOpen: () => undefined } : {})}
    />
  );
}

export const Default: Story = {
  render: () => <Stateful />,
  play: async ({ canvasElement }) => {
    const box = within(canvasElement).getByRole('checkbox', { name: 'Zaktualizować harmonogram' });
    await userEvent.click(box);
    await expect(box).toBeChecked();
  },
};

export const WithDetails: Story = { render: () => <Stateful withOpen /> };

export const Empty: Story = { args: { tasks: [] } };

export const AllThemes: Story = {
  render: () => (
    <ThemeGrid>
      <Stateful />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
