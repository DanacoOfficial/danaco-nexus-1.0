// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/booking/booking-page.test.tsx
// Responsibility:   Implements booking-page.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../../i18n/messages';
import { BookingPage } from './booking-page';

const t = messages('pl');

const page = {
  slug: 'jan-30',
  title: 'Rozmowa z Janem',
  description: 'Krótka rozmowa.',
  owner: 'Jan Kowalski',
  durationMinutes: 30,
  timeZone: 'Europe/Warsaw',
  location: 'Wideo',
  maxDaysAhead: 60,
  days: [0, 1, 2, 3, 4, 5, 6],
};

const slot = '2099-01-01T09:00:00.000Z';

function stub(handler: (url: string, init?: RequestInit) => Response) {
  const mock = vi.fn((url: string, init?: RequestInit) => Promise.resolve(handler(url, init)));
  vi.stubGlobal('fetch', mock);
  return mock;
}

function open(): HTMLElement {
  const days = screen
    .getAllByRole('button')
    .filter((button) => button.hasAttribute('aria-pressed') && !(button as HTMLButtonElement).disabled);
  const first = days[0] as HTMLElement;
  fireEvent.click(first);
  return first;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('BookingPage', () => {
  it('says that the page does not exist or cannot be loaded', async () => {
    stub(() => new Response(null, { status: 404 }));
    render(<BookingPage slug="brak" locale="pl" />);
    expect((await screen.findByRole('alert')).textContent).toBe(t.bookingMissing);
    cleanup();
    stub(() => new Response(null, { status: 500 }));
    render(<BookingPage slug="x" locale="pl" />);
    expect((await screen.findByRole('alert')).textContent).toBe(t.bookingUnavailable);
    cleanup();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('x'))),
    );
    render(<BookingPage slug="x" locale="pl" />);
    expect((await screen.findByRole('alert')).textContent).toBe(t.bookingUnavailable);
  });

  it('shows the offer, the free times of a chosen day and books one', async () => {
    const fetchMock = stub((url, init) => {
      if (init?.method === 'POST') return new Response(null, { status: 201 });
      if (url.includes('date=')) return Response.json({ slots: [slot] });
      return Response.json({ page });
    });
    render(<BookingPage slug="jan-30" locale="pl" />);
    expect(await screen.findByRole('heading', { name: 'Rozmowa z Janem' })).toBeTruthy();
    expect(screen.getByText('Jan Kowalski')).toBeTruthy();
    expect(screen.getByText(t.bookingDuration.replace('{minutes}', '30'))).toBeTruthy();
    open();
    const times = await screen.findAllByRole('listitem');
    fireEvent.click(within(times[0] as HTMLElement).getByRole('button'));
    fireEvent.change(screen.getByLabelText(t.bookingName), { target: { value: 'Ola' } });
    fireEvent.change(screen.getByLabelText(t.contactEmail), { target: { value: 'ola@example.com' } });
    fireEvent.change(screen.getByLabelText(t.bookingNote), { target: { value: 'Dzień dobry' } });
    fireEvent.submit(
      screen.getByRole('button', { name: t.bookingConfirm }).closest('form') as HTMLFormElement,
    );
    expect(await screen.findByRole('heading', { name: t.bookingDone })).toBeTruthy();
    expect(screen.getByText(t.bookingDoneHint.replace('{email}', 'ola@example.com'))).toBeTruthy();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      slot,
      name: 'Ola',
      email: 'ola@example.com',
      note: 'Dzień dobry',
      website: '',
    });
    expect(new Headers(post?.[1]?.headers).get('x-requested-with')).toBe('nexus');
  });

  it('says when a day has no free time or the times cannot be read', async () => {
    let answer: Response = Response.json({ slots: [] });
    stub((url) => (url.includes('date=') ? answer.clone() : Response.json({ page })));
    render(<BookingPage slug="jan-30" locale="pl" />);
    await screen.findByRole('heading', { name: 'Rozmowa z Janem' });
    open();
    expect(await screen.findByText(t.bookingNoSlots)).toBeTruthy();
    answer = new Response(null, { status: 500 });
    fireEvent.click(
      screen
        .getAllByRole('button')
        .filter(
          (button) => button.hasAttribute('aria-pressed') && !(button as HTMLButtonElement).disabled,
        )[1] as HTMLElement,
    );
    expect((await screen.findByRole('alert')).textContent).toBe(t.bookingUnavailableNow);
  });

  it.each([
    [409, t.bookingTaken],
    [429, t.bookingTooMany],
    [500, t.bookingFailed],
  ])('explains the refusal %i', async (status, text) => {
    stub((url, init) => {
      if (init?.method === 'POST') return new Response(null, { status });
      if (url.includes('date=')) return Response.json({ slots: [slot] });
      return Response.json({ page });
    });
    render(<BookingPage slug="jan-30" locale="pl" />);
    await screen.findByRole('heading', { name: 'Rozmowa z Janem' });
    open();
    fireEvent.click(within((await screen.findAllByRole('listitem'))[0] as HTMLElement).getByRole('button'));
    fireEvent.change(screen.getByLabelText(t.bookingName), { target: { value: 'Ola' } });
    fireEvent.change(screen.getByLabelText(t.contactEmail), { target: { value: 'ola@example.com' } });
    fireEvent.submit(
      screen.getByRole('button', { name: t.bookingConfirm }).closest('form') as HTMLFormElement,
    );
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(text);
    });
  });

  it('moves between months', async () => {
    stub(() => Response.json({ page }));
    render(<BookingPage slug="jan-30" locale="pl" />);
    await screen.findByRole('heading', { name: 'Rozmowa z Janem' });
    const title = () => screen.getByRole('heading', { level: 2 }).textContent;
    const before = title();
    fireEvent.click(screen.getByRole('button', { name: t.next }));
    expect(title()).not.toBe(before);
    fireEvent.click(screen.getByRole('button', { name: t.previous }));
    expect(title()).toBe(before);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
