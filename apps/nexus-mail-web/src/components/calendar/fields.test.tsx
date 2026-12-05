// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/fields.test.tsx
// Responsibility:   Implements fields.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { Participant } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Suggestion } from '@nexus-mail/client-core';
import { messages } from '../../i18n/messages';
import { ParticipantsField } from './participants-field';
import { RecurrenceEditor } from './recurrence-editor';
import { RemindersField, reminderLabel } from './reminders-field';
import { SeriesScopeDialog } from './series-scope-dialog';

const t = messages('pl');

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('RemindersField', () => {
  it('labels lead times in the largest fitting unit', () => {
    expect(reminderLabel(0, t)).toBe(t.reminderAtStart);
    expect(reminderLabel(15, t)).toBe('15 min przed');
    expect(reminderLabel(120, t)).toBe('2 godz. przed');
    expect(reminderLabel(1_440, t)).toBe('1 dni przed');
    expect(reminderLabel(20_160, t)).toBe('2 tyg. przed');
    expect(reminderLabel(90, t)).toBe('90 min przed');
  });

  it('adds a lead time in order, removes one, and stops offering used ones', () => {
    const onChange = vi.fn();
    render(<RemindersField t={t} value={[30]} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(t.addReminder), { target: { value: '10' } });
    expect(onChange).toHaveBeenLastCalledWith([10, 30]);
    fireEvent.change(screen.getByLabelText(t.addReminder), { target: { value: '' } });
    expect(onChange).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: `${t.remove} 30 min przed` }));
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(screen.queryByRole('option', { name: '30 min przed' })).toBeNull();
  });

  it('offers no more choices when all are used', () => {
    render(<RemindersField t={t} value={[0, 5, 10, 15, 30, 60, 120, 1_440, 10_080]} onChange={vi.fn()} />);
    expect(screen.queryByLabelText(t.addReminder)).toBeNull();
  });
});

describe('SeriesScopeDialog', () => {
  it('chooses the scope, defaulting to this event', () => {
    const onChoose = vi.fn();
    render(<SeriesScopeDialog t={t} action="edit" first={false} onChoose={onChoose} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(onChoose).toHaveBeenLastCalledWith('this');
    fireEvent.click(screen.getByLabelText(t.seriesScope_following));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(onChoose).toHaveBeenLastCalledWith('following');
  });

  it('leaves out "following" for the first event and words a removal as one', () => {
    render(<SeriesScopeDialog t={t} action="delete" first onChoose={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByLabelText(t.seriesScope_following)).toBeNull();
    expect(screen.getByRole('button', { name: t.delete })).toBeTruthy();
    expect(screen.getByRole('heading', { name: t.seriesDeleteTitle })).toBeTruthy();
  });
});

describe('RecurrenceEditor', () => {
  const weekdayName = (day: string) => day.toUpperCase();
  const start = '2026-10-12T09:00:00';

  function mount(value: Parameters<typeof RecurrenceEditor>[0]['value']) {
    const onChange = vi.fn();
    render(
      <RecurrenceEditor
        t={t}
        start={start}
        value={value}
        onChange={onChange}
        weekdayName={weekdayName as never}
      />,
    );
    return onChange;
  }

  it('offers the common choices and turns each into a rule', () => {
    const onChange = mount(null);
    fireEvent.change(screen.getByLabelText(t.repeat), { target: { value: 'daily' } });
    expect(onChange).toHaveBeenLastCalledWith({ frequency: 'daily' });
    fireEvent.change(screen.getByLabelText(t.repeat), { target: { value: 'weekdays' } });
    expect(onChange.mock.lastCall?.[0].byDay).toHaveLength(5);
    fireEvent.change(screen.getByLabelText(t.repeat), { target: { value: 'custom' } });
    expect(onChange).toHaveBeenLastCalledWith({ frequency: 'weekly', byDay: [{ day: 'mo' }] });
    expect(screen.queryByLabelText(t.repeatInterval)).toBeNull();
  });

  it('edits a custom weekly rule: interval, days and the end', () => {
    const onChange = mount({ frequency: 'weekly', byDay: [{ day: 'mo' }] });
    fireEvent.change(screen.getByLabelText(t.repeatInterval), { target: { value: '3' } });
    expect(onChange).toHaveBeenLastCalledWith({ frequency: 'weekly', byDay: [{ day: 'mo' }], interval: 3 });
    fireEvent.click(screen.getByRole('button', { name: 'WE' }));
    expect(onChange.mock.lastCall?.[0].byDay).toEqual([{ day: 'mo' }, { day: 'we' }]);
    fireEvent.click(screen.getByRole('button', { name: 'MO' }));
    expect(onChange.mock.lastCall?.[0].byDay).toEqual([{ day: 'mo' }]);
    fireEvent.change(screen.getByLabelText(t.repeatEnds), { target: { value: 'count' } });
    expect(onChange).toHaveBeenLastCalledWith({ frequency: 'weekly', byDay: [{ day: 'mo' }], count: 10 });
    fireEvent.change(screen.getByLabelText(t.repeatEnds), { target: { value: 'until' } });
    expect(onChange).toHaveBeenLastCalledWith({
      frequency: 'weekly',
      byDay: [{ day: 'mo' }],
      until: '2026-10-12T23:59:59',
    });
  });

  it('changes the unit and resets the day choices', () => {
    const onChange = mount({ frequency: 'weekly', byDay: [{ day: 'mo' }, { day: 'we' }] });
    fireEvent.change(screen.getByLabelText(t.repeatUnit), { target: { value: 'monthly' } });
    expect(onChange).toHaveBeenLastCalledWith({ frequency: 'monthly' });
    fireEvent.change(screen.getByLabelText(t.repeatUnit), { target: { value: 'weekly' } });
    expect(onChange).toHaveBeenLastCalledWith({ frequency: 'weekly', byDay: [{ day: 'mo' }] });
  });

  it('chooses a day of the month or a weekday of it, including the last one', () => {
    const onChange = mount({ frequency: 'monthly', interval: 2 });
    fireEvent.change(screen.getByLabelText(t.repeatOn), { target: { value: 'nth' } });
    expect(onChange).toHaveBeenLastCalledWith({
      frequency: 'monthly',
      interval: 2,
      byDay: [{ day: 'mo', nthOfPeriod: 2 }],
    });
    cleanup();
    const last = mount({ frequency: 'monthly', byDay: [{ day: 'mo', nthOfPeriod: -1 }] });
    fireEvent.change(screen.getByLabelText(t.repeatOn), { target: { value: 'day' } });
    expect(last).toHaveBeenLastCalledWith({ frequency: 'monthly' });
  });

  it('offers "last" when the start is in the last week of its month', () => {
    const onChange = vi.fn();
    render(
      <RecurrenceEditor
        t={t}
        start="2026-10-26T09:00:00"
        value={{ frequency: 'monthly' }}
        onChange={onChange}
        weekdayName={weekdayName as never}
      />,
    );
    fireEvent.change(screen.getByLabelText(t.repeatOn), { target: { value: 'last' } });
    expect(onChange).toHaveBeenLastCalledWith({
      frequency: 'monthly',
      byDay: [{ day: 'mo', nthOfPeriod: -1 }],
    });
  });

  it('sets the date and the count of the end', () => {
    const until = mount({ frequency: 'daily', until: '2026-12-01T23:59:59' });
    fireEvent.change(screen.getByLabelText(t.repeatEndsOn, { selector: 'input' }), {
      target: { value: '2026-12-31' },
    });
    expect(until).toHaveBeenLastCalledWith({ frequency: 'daily', until: '2026-12-31T23:59:59' });
    cleanup();
    const count = mount({ frequency: 'daily', count: 4 });
    fireEvent.change(screen.getByLabelText(t.repeatTimes), { target: { value: '7' } });
    expect(count).toHaveBeenLastCalledWith({ frequency: 'daily', count: 7 });
    fireEvent.change(screen.getByLabelText(t.repeatEnds), { target: { value: 'never' } });
    expect(count).toHaveBeenLastCalledWith({ frequency: 'daily' });
  });
});

describe('ParticipantsField', () => {
  const guests: Record<string, Participant> = {
    p1: { calendarAddress: 'mailto:anna@example.com', name: 'Anna', participationStatus: 'accepted' },
    p2: { calendarAddress: 'mailto:sala@example.com', kind: 'location', participationStatus: 'needs-action' },
    owner: { calendarAddress: 'mailto:jan@example.com', roles: { owner: true } },
  };

  function mount(extra: Partial<Parameters<typeof ParticipantsField>[0]> = {}) {
    const handlers = { onAdd: vi.fn(), onRemove: vi.fn() };
    const suggest = vi.fn((): Promise<Suggestion[]> =>
      Promise.resolve([{ name: 'Ola Nowak', email: 'ola@example.com', source: 'directory' }]),
    );
    render(
      <ParticipantsField
        t={t}
        participants={guests}
        suggest={suggest}
        resources={null}
        {...handlers}
        {...extra}
      />,
    );
    return { ...handlers, suggest };
  }

  it('lists the invited with their answers, without the organizer', () => {
    const { onRemove } = mount();
    expect(screen.getByText('Anna')).toBeTruthy();
    expect(screen.getByText((content) => content.includes(t.rsvpAccepted))).toBeTruthy();
    expect(screen.getByText((content) => content.includes(t.resourceKind))).toBeTruthy();
    expect(screen.queryByText('jan@example.com')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: `${t.remove} Anna` }));
    expect(onRemove).toHaveBeenCalledWith('p1');
  });

  it('adds a typed address on Enter or the button, refusing a wrong one', () => {
    const { onAdd } = mount();
    const input = screen.getByLabelText(t.eventGuests);
    fireEvent.change(input, { target: { value: 'zle' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByRole('alert').textContent).toBe(t.recipientsInvalid);
    fireEvent.change(input, { target: { value: 'ewa@example.com' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onAdd).toHaveBeenLastCalledWith({ name: '', email: 'ewa@example.com' });
    fireEvent.change(input, { target: { value: 'adam@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.addPerson }));
    expect(onAdd).toHaveBeenLastCalledWith({ name: '', email: 'adam@example.com' });
    fireEvent.keyDown(input, { key: 'a' });
  });

  it('suggests contacts and people of the organization after a short pause', async () => {
    vi.useFakeTimers();
    const { onAdd, suggest } = mount();
    const input = screen.getByLabelText(t.eventGuests);
    fireEvent.change(input, { target: { value: 'o' } });
    await vi.advanceTimersByTimeAsync(300);
    expect(suggest).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: 'ol' } });
    await vi.advanceTimersByTimeAsync(300);
    vi.useRealTimers();
    fireEvent.click(await screen.findByRole('button', { name: /Ola Nowak/ }));
    expect(onAdd).toHaveBeenCalledWith({ name: 'Ola Nowak', email: 'ola@example.com' });
  });

  it('adds a room from the catalog, and says when there is none', async () => {
    const resources = vi.fn(() =>
      Promise.resolve([
        {
          id: 'r1',
          type: 'location' as const,
          name: 'Sala Gdańsk',
          email: 'gdansk@example.com',
          description: '10 miejsc',
        },
      ]),
    );
    const { onAdd } = mount({ resources });
    fireEvent.click(screen.getByRole('button', { name: t.addRoom }));
    fireEvent.click(await screen.findByRole('button', { name: /Sala Gdańsk/ }));
    expect(onAdd).toHaveBeenCalledWith({
      name: 'Sala Gdańsk',
      email: 'gdansk@example.com',
      kind: 'location',
    });
    cleanup();
    mount({ resources: () => Promise.resolve([]) });
    fireEvent.click(screen.getByRole('button', { name: t.addRoom }));
    expect(await screen.findByText(t.noRooms)).toBeTruthy();
    cleanup();
    mount({ resources: () => Promise.reject(new Error('x')) });
    fireEvent.click(screen.getByRole('button', { name: t.addRoom }));
    await waitFor(() => {
      expect(screen.getByText(t.noRooms)).toBeTruthy();
    });
  });

  it('is read only when the person may not change the guest list', () => {
    mount({ readOnly: true, resources: () => Promise.resolve([]) });
    expect(screen.queryByLabelText(t.eventGuests)).toBeNull();
    expect(screen.queryByRole('button', { name: t.addRoom })).toBeNull();
    expect(screen.queryByRole('button', { name: `${t.remove} Anna` })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
