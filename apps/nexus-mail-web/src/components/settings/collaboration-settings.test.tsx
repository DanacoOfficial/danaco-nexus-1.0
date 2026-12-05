// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/collaboration-settings.test.tsx
// Responsibility:   Implements collaboration-settings.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { DEFAULT_SETTINGS } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../../i18n/messages';
import { BookingSection } from './booking-section';
import { CalendarSection } from './calendar-section';
import { ConnectSection } from './connect-section';
import type { SettingsContext } from './context';

const t = messages('pl');

function context(overrides: Partial<SettingsContext> = {}): SettingsContext {
  return {
    t,
    locale: 'pl-PL',
    email: 'jan@example.com',
    settings: DEFAULT_SETTINGS,
    settingsError: false,
    updateSettings: vi.fn(() => Promise.resolve()),
    connectHost: 'mail.example.com',
    zone: 'Europe/Warsaw',
    calendars: [{ id: 'c1', name: 'Osobisty', isSubscribed: true, sortOrder: 0 }],
    online: true,
    onClose: vi.fn(),
    ...overrides,
  } as unknown as SettingsContext;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ConnectSection', () => {
  it('lists the addresses of every service and the user name', () => {
    render(<ConnectSection {...context()} />);
    expect(screen.getByText('jan@example.com')).toBeTruthy();
    expect(screen.getByText('mail.example.com:993')).toBeTruthy();
    expect(screen.getByText('mail.example.com:465')).toBeTruthy();
    expect(screen.getByText('mail.example.com:587')).toBeTruthy();
    expect(screen.getByText('https://mail.example.com/.well-known/caldav')).toBeTruthy();
    expect(screen.getByText('https://mail.example.com/.well-known/carddav')).toBeTruthy();
    expect(screen.getByText(t.connectThunderbird)).toBeTruthy();
    expect(screen.getByText(t.connectAndroid)).toBeTruthy();
  });

  it('copies an address and shows that it was copied', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<ConnectSection {...context()} />);
    fireEvent.click(screen.getByRole('button', { name: `${t.copy}: ${t.connectImap}` }));
    expect(writeText).toHaveBeenCalledWith('mail.example.com:993');
    expect(await screen.findByText(t.copied)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: t.copy })[0] as HTMLElement);
    expect(writeText).toHaveBeenLastCalledWith('jan@example.com');
  });

  it('forgets the mark when copying is refused, and leads to the app passwords', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('x')) } });
    const onSection = vi.fn();
    render(<ConnectSection {...context()} onSection={onSection} />);
    fireEvent.click(screen.getByRole('button', { name: `${t.copy}: ${t.connectCaldav}` }));
    await waitFor(() => {
      expect(screen.queryByText(t.copied)).toBeNull();
    });
    fireEvent.click(screen.getByRole('button', { name: t.appPasswords }));
    expect(onSection).toHaveBeenCalledWith('appPasswords');
  });
});

describe('CalendarSection', () => {
  it('stores the zone, the first day of the week and the default reminder', () => {
    const ctx = context();
    render(<CalendarSection {...ctx} />);
    fireEvent.change(screen.getByLabelText(t.calendarZone), { target: { value: 'Europe/London' } });
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({ timeZone: 'Europe/London' });
    fireEvent.change(screen.getByLabelText(t.calendarWeekStart), { target: { value: '0' } });
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({ weekStartsOn: 0 });
    fireEvent.change(screen.getByLabelText(t.calendarWeekStart), { target: { value: '1' } });
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({ weekStartsOn: 1 });
    fireEvent.change(screen.getByLabelText(t.calendarDefaultReminder), { target: { value: '60' } });
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({ defaultReminderMinutes: 60 });
    fireEvent.change(screen.getByLabelText(t.calendarDefaultReminder), { target: { value: '' } });
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({ defaultReminderMinutes: null });
    expect(
      screen.getByRole('option', { name: t.calendarZoneDevice.replace('{zone}', 'Europe/Warsaw') }),
    ).toBeTruthy();
  });
});

describe('BookingSection', () => {
  const page = {
    slug: 'jan-30',
    title: 'Rozmowa',
    description: '',
    durationMinutes: 30,
    bufferMinutes: 0,
    minNoticeMinutes: 240,
    maxDaysAhead: 30,
    timeZone: 'Europe/Warsaw',
    days: [1, 2, 3, 4, 5],
    startMinute: 540,
    endMinute: 1020,
    calendarId: null,
    location: '',
    enabled: true,
  };

  function stubFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
    const fetchMock = vi.fn((url: string, init?: RequestInit) => Promise.resolve(handler(url, init)));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it('starts empty, validates the address and publishes a page', async () => {
    const fetchMock = stubFetch((_url, init) =>
      init?.method === 'PUT' ? Response.json({ page }) : Response.json({ page: null }),
    );
    render(<BookingSection {...context()} />);
    fireEvent.click(await screen.findByRole('button', { name: t.bookingPublish }));
    expect(screen.getByRole('alert').textContent).toBe(t.bookingSlugInvalid);
    fireEvent.change(screen.getByLabelText(t.bookingSlug), { target: { value: 'JAN-30' } });
    fireEvent.change(screen.getByLabelText(t.bookingTitle), { target: { value: 'Rozmowa' } });
    fireEvent.click(screen.getByRole('button', { name: t.bookingPublish }));
    expect(await screen.findByText(t.bookingActive, { exact: false })).toBeTruthy();
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT');
    expect(JSON.parse(String(put?.[1]?.body))).toMatchObject({
      slug: 'jan-30',
      title: 'Rozmowa',
      durationMinutes: 30,
    });
    expect(new Headers(put?.[1]?.headers).get('x-requested-with')).toBe('nexus');
    expect(screen.getByRole('link').getAttribute('href')).toContain('/book/jan-30');
  });

  it('refuses hours that end before they begin', async () => {
    stubFetch(() => Response.json({ page: null }));
    render(<BookingSection {...context()} />);
    fireEvent.change(await screen.findByLabelText(t.bookingSlug), { target: { value: 'jan-30' } });
    fireEvent.change(screen.getByLabelText(t.bookingFrom), { target: { value: '18:00' } });
    fireEvent.click(screen.getByRole('button', { name: t.bookingPublish }));
    expect(screen.getByRole('alert').textContent).toBe(t.bookingHoursInvalid);
  });

  it('shows an existing page, edits its days and says when the address is taken or saving failed', async () => {
    let answer = 409;
    const fetchMock = stubFetch((_url, init) => {
      if (init?.method === 'PUT') return new Response(null, { status: answer });
      return Response.json({ page, active: false });
    });
    render(<BookingSection {...context()} />);
    expect(((await screen.findByLabelText(t.bookingSlug)) as HTMLInputElement).value).toBe('jan-30');
    expect(screen.getByText(t.bookingInactive, { exact: false })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'sob.' }));
    fireEvent.click(screen.getByRole('button', { name: 'pon.' }));
    fireEvent.change(screen.getByLabelText(t.bookingLength), { target: { value: '45' } });
    fireEvent.change(screen.getByLabelText(t.eventCalendar), { target: { value: 'c1' } });
    fireEvent.click(screen.getByLabelText(t.bookingEnabled));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.bookingSlugTaken);
    answer = 500;
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(t.saveFailed);
    });
    const put = fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT').at(-1);
    expect(JSON.parse(String(put?.[1]?.body))).toMatchObject({
      days: [1, 2, 3, 4, 5, 6].filter((day) => day !== 1),
      durationMinutes: 45,
      calendarId: 'c1',
      enabled: false,
    });
  });

  it('removes the page', async () => {
    const fetchMock = stubFetch((_url, init) =>
      init?.method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json({ page, active: true }),
    );
    render(<BookingSection {...context()} />);
    fireEvent.click(await screen.findByRole('button', { name: t.bookingRemove }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: t.bookingRemove })).toBeNull();
    });
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(true);
    expect((screen.getByLabelText(t.bookingSlug) as HTMLInputElement).value).toBe('');
  });

  it('reports a failed load and a failed removal', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('x'))),
    );
    render(<BookingSection {...context()} />);
    await screen.findByLabelText(t.bookingSlug);
    expect(screen.getByRole('alert').textContent).toBe(t.error);
    cleanup();
    stubFetch((_url, init) =>
      init?.method === 'DELETE' ? new Response(null, { status: 500 }) : Response.json({ page }),
    );
    render(<BookingSection {...context()} />);
    fireEvent.click(await screen.findByRole('button', { name: t.bookingRemove }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
