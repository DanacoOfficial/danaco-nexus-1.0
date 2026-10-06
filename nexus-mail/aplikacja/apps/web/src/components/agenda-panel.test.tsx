// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { AgendaPanel, durationMinutes, pendingInvitation, weekRange } from './agenda-panel';

const t = messages('pl');
const now = () => new Date(2026, 9, 5, 14, 30);
const standUp = {
  id: 'ev1',
  calendarIds: { c1: true as const },
  title: 'Stand-up',
  start: '2026-10-05T09:00:00',
  duration: 'PT15M',
};

function calendarApi(
  overrides: Partial<Record<'calendars' | 'events' | 'save' | 'remove' | 'respond', unknown>> = {},
) {
  return {
    calendars: vi.fn(() =>
      Promise.resolve([
        { id: 'c0', name: 'Inny', isSubscribed: true, sortOrder: 1 },
        { id: 'c1', name: 'Mój', isDefault: true, isSubscribed: true, sortOrder: 0 },
      ]),
    ),
    events: vi.fn(() =>
      Promise.resolve([
        standUp,
        { id: 't1', '@type': 'Task', calendarIds: {}, title: 'Zadanie ukryte' },
        { id: 'e2', calendarIds: {}, title: 'Bez początku' },
      ]),
    ),
    save: vi.fn(() => Promise.resolve('ev2')),
    remove: vi.fn(() => Promise.resolve()),
    respond: vi.fn(() => Promise.resolve()),
    ...overrides,
  } as never as Parameters<typeof AgendaPanel>[0]['api'] & Record<string, ReturnType<typeof vi.fn>>;
}

describe('agenda helpers', () => {
  it('computes the week range and duration minutes', () => {
    const range = weekRange(now());
    expect(new Date(range.before).getTime() - new Date(range.after).getTime()).toBe(7 * 86_400_000);
    expect(new Date(range.after).getHours()).toBe(0);
    expect(durationMinutes('PT1H30M')).toBe(90);
    expect(durationMinutes('PT2H')).toBe(120);
    expect(durationMinutes('PT45M')).toBe(45);
    expect(durationMinutes('P1D')).toBe(0);
    expect(durationMinutes(undefined)).toBe(0);
  });
});

afterEach(cleanup);

describe('AgendaPanel', () => {
  it('lists the week, adds an event to the default calendar and removes one', async () => {
    const api = calendarApi();
    const onClose = vi.fn();
    render(
      <AgendaPanel
        t={t}
        api={api}
        timeZone="Europe/Warsaw"
        me="jan@example.com"
        now={now}
        onClose={onClose}
      />,
    );
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect(await screen.findByText('Stand-up')).toBeTruthy();
    expect(screen.getByText('2026-10-05 09:00')).toBeTruthy();
    expect(screen.getByText('(15 min)')).toBeTruthy();
    expect(screen.queryByText('Zadanie ukryte')).toBeNull();
    expect(screen.getByText('Bez początku')).toBeTruthy();

    fireEvent.click(screen.getByText(t.addEvent));
    expect(screen.getByRole('alert').textContent).toBe(t.eventInvalid);
    fireEvent.change(screen.getByLabelText(t.eventTitle), { target: { value: ' Plan ' } });
    fireEvent.change(screen.getByLabelText(t.eventStart), { target: { value: '2026-10-06T10:00' } });
    fireEvent.change(screen.getByLabelText(t.eventMinutes), { target: { value: '' } });
    fireEvent.click(screen.getByText(t.addEvent));
    await waitFor(() => {
      expect(api.save).toHaveBeenCalledWith({
        calendarIds: { c1: true },
        title: 'Plan',
        start: '2026-10-06T10:00:00',
        timeZone: 'Europe/Warsaw',
        duration: 'PT60M',
      });
    });
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });

    fireEvent.click(screen.getByRole('button', { name: `${t.delete} Stand-up` }));
    await waitFor(() => {
      expect(api.remove).toHaveBeenCalledWith('ev1');
    });
    fireEvent.click(screen.getByText(t.close));
    expect(onClose).toHaveBeenCalled();
  });

  it('reports an empty week, load and save failures', async () => {
    const empty = calendarApi({
      events: vi.fn(() => Promise.resolve([])),
      calendars: vi.fn(() => Promise.resolve([])),
    });
    const view = render(
      <AgendaPanel t={t} api={empty} timeZone="UTC" me="jan@example.com" now={now} onClose={vi.fn()} />,
    );
    expect(await screen.findByText(t.noEvents)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.eventTitle), { target: { value: 'X' } });
    fireEvent.change(screen.getByLabelText(t.eventStart), { target: { value: '2026-10-06T10:00' } });
    fireEvent.click(screen.getByText(t.addEvent));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
    view.unmount();

    const failing = calendarApi({
      events: vi.fn(() => Promise.reject(new Error('down'))),
    });
    const second = render(
      <AgendaPanel t={t} api={failing} timeZone="UTC" me="jan@example.com" onClose={vi.fn()} />,
    );
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
    second.unmount();

    const broken = calendarApi({ remove: vi.fn(() => Promise.reject(new Error('gone'))) });
    render(
      <AgendaPanel t={t} api={broken} timeZone="UTC" me="jan@example.com" now={now} onClose={vi.fn()} />,
    );
    fireEvent.click(await screen.findByRole('button', { name: `${t.delete} Stand-up` }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
  });
});

describe('invitations in the agenda', () => {
  const invite = {
    id: 'ev9',
    calendarIds: {},
    title: 'Przegląd',
    start: '2026-10-06T10:00:00',
    participants: {
      org: { calendarAddress: 'mailto:anna@example.com', participationStatus: 'accepted' as const },
      me: { calendarAddress: 'mailto:Jan@Example.com', participationStatus: 'needs-action' as const },
    },
  };

  it('finds the pending answer of the signed-in user', () => {
    expect(pendingInvitation(invite, 'jan@example.com')).toBe('me');
    expect(pendingInvitation(invite, 'ewa@example.com')).toBeUndefined();
    expect(pendingInvitation({ ...invite, participants: null }, 'jan@example.com')).toBeUndefined();
    // Invited at a mailbox address other than the sign-in address.
    expect(pendingInvitation(invite, ['jan@example.org', 'jan@example.com'])).toBe('me');
    expect(pendingInvitation(invite, [])).toBeUndefined();
  });

  it('accepts and declines invitations and reports failures', async () => {
    const api = calendarApi({ events: vi.fn(() => Promise.resolve([invite])) });
    const view = render(
      <AgendaPanel t={t} api={api} timeZone="UTC" me="jan@example.com" now={now} onClose={vi.fn()} />,
    );
    fireEvent.click(await screen.findByText(t.accept));
    await waitFor(() => {
      expect(api.respond).toHaveBeenCalledWith('ev9', 'me', 'accepted');
    });
    fireEvent.click(screen.getByText(t.decline));
    await waitFor(() => {
      expect(api.respond).toHaveBeenLastCalledWith('ev9', 'me', 'declined');
    });
    view.unmount();
    const failing = calendarApi({
      events: vi.fn(() => Promise.resolve([invite])),
      respond: vi.fn(() => Promise.reject(new Error('x'))),
    });
    render(
      <AgendaPanel t={t} api={failing} timeZone="UTC" me="jan@example.com" now={now} onClose={vi.fn()} />,
    );
    fireEvent.click(await screen.findByText(t.accept));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
  });
});
