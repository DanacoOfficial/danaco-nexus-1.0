// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/calendar-grid.stories.tsx
// Responsibility:   Implements calendar-grid.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { CalendarGrid, type CalendarEvent, type CalendarGridProps } from './calendar-grid.js';

const today = new Date(2026, 9, 11);

const events: CalendarEvent[] = [
  {
    id: 'e1',
    title: 'Spotkanie zespołu',
    start: new Date(2026, 9, 12, 9, 0),
    end: new Date(2026, 9, 12, 10, 0),
  },
  {
    id: 'e2',
    title: 'Przegląd umowy',
    start: new Date(2026, 9, 12, 13, 30),
    end: new Date(2026, 9, 12, 14, 30),
    tone: 'warning',
  },
  {
    id: 'e3',
    title: 'Lunch z klientem',
    start: new Date(2026, 9, 12, 12, 0),
    end: new Date(2026, 9, 12, 13, 0),
    tone: 'success',
  },
  {
    id: 'e4',
    title: 'Termin płatności',
    start: new Date(2026, 9, 12, 17, 0),
    end: new Date(2026, 9, 12, 17, 30),
    tone: 'danger',
  },
  { id: 'e5', title: 'Urlop Jana', start: new Date(2026, 9, 14), end: new Date(2026, 9, 17), allDay: true },
  {
    id: 'e6',
    title: 'Demonstracja wersji',
    start: new Date(2026, 9, 21, 11, 0),
    end: new Date(2026, 9, 21, 12, 0),
  },
];

const labels = {
  grid: 'Październik 2026',
  more: (count: number) => `+${count} więcej`,
  allDay: 'Cały dzień',
};

const meta = {
  title: 'Web/CalendarGrid',
  component: CalendarGrid,
  parameters: { layout: 'fullscreen' },
  args: {
    date: today,
    selected: today,
    today,
    events,
    locale: 'pl-PL',
    labels,
    onSelectDate: () => undefined,
    onOpenEvent: () => undefined,
  },
} satisfies Meta<typeof CalendarGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

function Interactive(props: Partial<CalendarGridProps>) {
  const [selected, setSelected] = useState(today);
  return (
    <CalendarGrid
      date={today}
      today={today}
      events={events}
      locale="pl-PL"
      labels={labels}
      {...props}
      selected={selected}
      onSelectDate={setSelected}
      onOpenEvent={() => undefined}
    />
  );
}

export const Month: Story = {
  render: () => <Interactive />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const start = canvas.getByRole('button', { name: /11 października 2026/ });
    await expect(start).toHaveAttribute('aria-current', 'date');
    start.focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('button', { name: /12 października 2026/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(canvas.getByRole('button', { name: /19 października 2026/ })).toHaveFocus();
    await expect(canvas.getAllByText('+1 więcej').length).toBeGreaterThan(0);
  },
};

export const Week: Story = { render: () => <Interactive mode="week" /> };

export const AllThemes: Story = {
  render: () => (
    <ThemeGrid>
      <Interactive />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
