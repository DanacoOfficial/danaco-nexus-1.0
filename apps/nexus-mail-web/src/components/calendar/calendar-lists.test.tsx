// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/calendar-lists.test.tsx
// Responsibility:   Implements calendar-lists.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { Calendar, CalendarFeed } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../../i18n/messages';
import { CalendarManager, type CalendarManagerProps } from './calendar-manager';
import { CalendarRail, type CalendarRailProps } from './calendar-rail';

const t = messages('pl');
afterEach(cleanup);

const own: Calendar = {
  id: 'c1',
  name: 'Osobisty',
  color: 'blue',
  isDefault: true,
  isSubscribed: true,
  sortOrder: 0,
  isVisible: true,
};
const shared: Calendar = {
  id: 'c2',
  name: 'Zespołowy',
  isSubscribed: true,
  sortOrder: 1,
  isVisible: false,
  myRights: { mayReadItems: true },
};
const feed: CalendarFeed = { id: 'f1', name: 'Święta', url: 'https://example.com/a.ics', color: 'red' };

describe('CalendarRail', () => {
  function mount(extra: Partial<CalendarRailProps> = {}) {
    const handlers = {
      onToggle: vi.fn(),
      onToggleFeed: vi.fn(),
      onManage: vi.fn(),
      onImport: vi.fn(),
      onExport: vi.fn(),
      onSubscribe: vi.fn(() => Promise.resolve()),
      onUnsubscribe: vi.fn(),
    };
    render(
      <CalendarRail
        t={t}
        calendars={[own, shared]}
        feeds={[feed]}
        hiddenFeeds={['f1']}
        online
        {...handlers}
        {...extra}
      />,
    );
    return handlers;
  }

  it('lists own, shared and web calendars with their visibility', () => {
    const { onToggle, onToggleFeed, onManage } = mount();
    expect((screen.getByRole('checkbox', { name: /Osobisty/ }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole('checkbox', { name: /Zespołowy/ }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole('checkbox', { name: /Święta/ }) as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByRole('checkbox', { name: /Osobisty/ }));
    expect(onToggle).toHaveBeenCalledWith(own);
    fireEvent.click(screen.getByRole('checkbox', { name: /Święta/ }));
    expect(onToggleFeed).toHaveBeenCalledWith(feed);
    fireEvent.click(screen.getByRole('button', { name: `${t.calendarEdit}: Osobisty` }));
    expect(onManage).toHaveBeenCalledWith(own);
    fireEvent.click(screen.getByRole('button', { name: t.calendarNew }));
    expect(onManage).toHaveBeenLastCalledWith(null);
  });

  it('cannot change calendars offline', () => {
    mount({ online: false });
    expect((screen.getByRole('checkbox', { name: /Osobisty/ }) as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: t.calendarNew }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('hides the shared section when nothing is shared', () => {
    mount({ calendars: [own] });
    expect(screen.queryByText(t.calendarsShared)).toBeNull();
  });

  it('imports into the default calendar and exports', () => {
    const { onImport, onExport } = mount();
    const file = new File(['BEGIN:VCALENDAR'], 'a.ics', { type: 'text/calendar' });
    fireEvent.change(screen.getByLabelText(t.calendarImport, { selector: 'input' }), {
      target: { files: [file] },
    });
    expect(onImport).toHaveBeenCalledWith(file, 'c1');
    fireEvent.change(screen.getByLabelText(t.calendarImport, { selector: 'input' }), {
      target: { files: [] },
    });
    expect(onImport).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: t.calendarExport }));
    expect(onExport).toHaveBeenCalledWith(null);
  });

  it('subscribes to a calendar from the web, turning webcal into https, and reports a failure', async () => {
    const onSubscribe = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(undefined);
    mount({ onSubscribe });
    fireEvent.click(screen.getByRole('button', { name: t.calendarSubscribe }));
    fireEvent.change(screen.getByLabelText(t.calendarFeedUrl), {
      target: { value: 'webcal://example.com/a.ics' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: t.calendarSubscribe }).at(-1) as HTMLElement);
    expect(onSubscribe).toHaveBeenLastCalledWith('webcal://example.com/a.ics', 'https://example.com/a.ics');
    expect((await screen.findByRole('alert')).textContent).toBe(t.calendarSubscribeFailed);
    fireEvent.change(screen.getByLabelText(t.calendarName), { target: { value: 'Moje święta' } });
    fireEvent.click(screen.getAllByRole('button', { name: t.calendarSubscribe }).at(-1) as HTMLElement);
    await waitFor(() => {
      expect(screen.queryByLabelText(t.calendarFeedUrl)).toBeNull();
    });
    expect(onSubscribe).toHaveBeenLastCalledWith('Moje święta', 'https://example.com/a.ics');
  });

  it('removes a subscription', () => {
    const { onUnsubscribe } = mount();
    fireEvent.click(screen.getByRole('button', { name: `${t.calendarUnsubscribe}: Święta` }));
    expect(onUnsubscribe).toHaveBeenCalledWith(feed);
  });
});

describe('CalendarManager', () => {
  function mount(extra: Partial<CalendarManagerProps> = {}) {
    const handlers = {
      onCreate: vi.fn(() => Promise.resolve()),
      onUpdate: vi.fn(() => Promise.resolve()),
      onRemove: vi.fn(() => Promise.resolve()),
      onShare: vi.fn(() => Promise.resolve()),
      onClose: vi.fn(),
    };
    const principals = {
      byEmail: vi.fn((address: string) =>
        Promise.resolve(
          address === 'anna@example.com'
            ? { id: 'p1', type: 'individual' as const, name: 'Anna', email: address }
            : null,
        ),
      ),
      byIds: vi.fn(() =>
        Promise.resolve([{ id: 'p9', type: 'individual' as const, name: 'Ola', email: 'ola@example.com' }]),
      ),
    };
    render(<CalendarManager t={t} calendar={null} principals={principals} online {...handlers} {...extra} />);
    return { ...handlers, principals };
  }

  it('creates a calendar with a name and a colour', async () => {
    const { onCreate, onClose } = mount();
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(screen.getByRole('alert').textContent).toBe(t.calendarNameMissing);
    fireEvent.change(screen.getByLabelText(t.calendarName), { target: { value: ' Projekt ' } });
    fireEvent.click(screen.getByLabelText('green'));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(onCreate).toHaveBeenCalledWith('Projekt', 'green');
    expect(screen.queryByText(t.calendarSharing)).toBeNull();
  });

  it('renames a calendar and says when saving failed', async () => {
    const onUpdate = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(undefined);
    const { onClose } = mount({ calendar: { ...own, shareWith: null }, onUpdate });
    fireEvent.change(screen.getByLabelText(t.calendarName), { target: { value: 'Inny' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(onUpdate).toHaveBeenLastCalledWith('c1', { name: 'Inny', color: 'blue' });
  });

  it('shares with a person found by address, changes and withdraws access', async () => {
    const { onShare, principals } = mount({
      calendar: { ...own, shareWith: { p9: { mayReadItems: true, mayReadFreeBusy: true } } },
    });
    expect(await screen.findByText('Ola')).toBeTruthy();
    fireEvent.change(screen.getAllByLabelText(t.calendarAccess, { selector: 'select' })[0] as HTMLElement, {
      target: { value: 'write' },
    });
    await waitFor(() => {
      expect(onShare).toHaveBeenLastCalledWith('c1', 'p9', 'write');
    });
    fireEvent.click(screen.getByRole('button', { name: t.calendarUnshare }));
    await waitFor(() => {
      expect(onShare).toHaveBeenLastCalledWith('c1', 'p9', null);
    });
    fireEvent.change(screen.getByLabelText(t.delegateAddress), { target: { value: 'nikt@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.calendarShare }));
    expect(await screen.findByText(t.delegateNotFound)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.delegateAddress), { target: { value: 'anna@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.calendarShare }));
    await waitFor(() => {
      expect(onShare).toHaveBeenLastCalledWith('c1', 'p1', 'read');
    });
    expect(principals.byEmail).toHaveBeenCalledTimes(2);
  });

  it('deletes a calendar only after a confirmation, and not the default one', async () => {
    const { onRemove, onClose } = mount({ calendar: { ...shared, isVisible: true } });
    fireEvent.click(screen.getByRole('button', { name: t.calendarDelete }));
    expect(screen.getByText(t.calendarDeleteConfirm.replace('{name}', 'Zespołowy'))).toBeTruthy();
    cleanup();
    mount({ calendar: { ...shared, isVisible: true }, onRemove, onClose });
    fireEvent.click(screen.getByRole('button', { name: t.calendarDelete }));
    fireEvent.click(screen.getAllByRole('button', { name: t.delete }).at(-1) as HTMLElement);
    await waitFor(() => {
      expect(onRemove).toHaveBeenCalledWith('c2');
    });
    cleanup();
    mount({ calendar: own });
    expect((screen.getByRole('button', { name: t.calendarDelete }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('has no sharing section without a directory service, and saves nothing offline', () => {
    mount({ calendar: own, principals: null, online: false });
    expect(screen.queryByText(t.calendarSharing)).toBeNull();
    expect((screen.getByRole('button', { name: t.save }) as HTMLButtonElement).disabled).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
