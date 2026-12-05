// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/components.test.tsx
// Responsibility:   Implements components.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { Email } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { currentTheme } from './message-frame';
import { ReaderPane, type ReaderActions } from './reader-pane';
import { Sidebar, type SidebarProps } from './sidebar';
import { email, mailbox } from './test-support/fixtures';
import { applyTheme, ThemeSwitcher } from '@nexus-mail/design-system/web';
import { accessibilityViolations } from '../../../../tests/nexus-mail-client/setup/accessibility';

const themeLabels = (t: ReturnType<typeof messages>) => ({
  theme: t.theme,
  light: t.themeLight,
  dark: t.themeDark,
  amoled: t.themeAmoled,
  midnight: t.themeMidnight,
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const t = messages('pl');

function sidebarProps(overrides: Partial<SidebarProps> = {}): SidebarProps {
  return {
    t,
    module: 'mail',
    onModule: vi.fn(),
    available: ['mail', 'calendar', 'tasks', 'notes', 'settings'],
    mailboxes: [
      mailbox('b', null, 'Projekty'),
      mailbox('f', null, 'Faktury', { parentId: 'b' }),
      mailbox('a', null, 'Archiwalne'),
      mailbox('t', 'trash', 'Kosz'),
      mailbox('i', 'inbox', 'Odebrane', { unreadEmails: 3 }),
      mailbox('d', 'drafts', 'Szkice', { totalEmails: 2 }),
      mailbox('s', null, 'Snoozed'),
      mailbox('n', null, 'Notes'),
      mailbox('h', null, 'Ukryty', { isSubscribed: false }),
    ],
    current: 'i',
    categories: [{ id: 'pilne', name: 'Pilne', color: 'red' }],
    activeQuery: '',
    onOpen: vi.fn(),
    onCompose: vi.fn(),
    onDrop: vi.fn(),
    onCategory: vi.fn(),
    onManageFolders: vi.fn(),
    onNewFolder: vi.fn(),
    onDropToModule: vi.fn(),
    onDropCategory: vi.fn(),
    ...overrides,
  };
}

describe('sidebar', () => {
  const props = sidebarProps;

  const dropData = (types: string[], value: string) => ({ dataTransfer: { types, getData: () => value } });

  it('lists the folder tree: system folders first, children below their parent, data folders left out', () => {
    render(<Sidebar {...props()} />);
    const folders = screen.getByRole('navigation', { name: t.folders });
    const names = [...folders.querySelectorAll('span.truncate')].map((node) => node.textContent);
    expect(names).toEqual(['Odebrane', 'Szkice', 'Kosz', 'Archiwalne', 'Projekty', 'Faktury', 'Odłożone']);
    expect(
      within(folders)
        .getByRole('button', { name: /Odebrane/ })
        .getAttribute('aria-current'),
    ).toBe('page');
    expect(within(folders).getByRole('button', { name: /Odebrane/ }).textContent).toContain('3');
    expect(within(folders).getByRole('button', { name: /Szkice/ }).textContent).toContain('2');
  });

  it('collapses and expands a folder with children', () => {
    render(<Sidebar {...props()} />);
    fireEvent.click(screen.getByRole('button', { name: `${t.collapse} Projekty` }));
    expect(screen.queryByText('Faktury')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: `${t.expand} Projekty` }));
    expect(screen.getByText('Faktury')).toBeTruthy();
  });

  it('opens folders, composes, switches modules and manages folders', () => {
    const p = props();
    render(<Sidebar {...p} />);
    fireEvent.click(screen.getByText('Kosz'));
    expect(p.onOpen).toHaveBeenCalledWith('t');
    fireEvent.click(screen.getByText(t.compose));
    fireEvent.click(screen.getByRole('button', { name: t.calendar }));
    fireEvent.click(screen.getByText(t.newFolder));
    fireEvent.click(screen.getByText(t.manageFolders));
    expect(p.onCompose).toHaveBeenCalled();
    expect(p.onModule).toHaveBeenCalledWith('calendar');
    expect(p.onNewFolder).toHaveBeenCalled();
    expect(p.onManageFolders).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: t.contacts })).toBeNull();
    expect(screen.getByRole('button', { name: t.moduleMail }).getAttribute('aria-current')).toBe('page');
  });

  it('marks no folder as current while a search is shown', () => {
    render(<Sidebar {...props({ activeQuery: 'label:Pilne' })} />);
    expect(screen.getByRole('button', { name: /Odebrane/ }).getAttribute('aria-current')).toBeNull();
  });

  it('accepts messages dropped on a folder, a category, tasks and calendar', () => {
    const p = props();
    render(<Sidebar {...p} />);
    const mime = 'application/x-nexus-emails';
    const folder = screen.getByText('Kosz').closest('button')!;
    expect(fireEvent.dragOver(folder, dropData([mime], ''))).toBe(false);
    expect(fireEvent.dragOver(folder, dropData(['text/plain'], ''))).toBe(true);
    fireEvent.drop(folder, dropData([mime], JSON.stringify(['e1', 5])));
    fireEvent.drop(folder, dropData([mime], '{"x":1}'));
    fireEvent.drop(folder, dropData([mime], ''));
    expect(p.onDrop).toHaveBeenCalledTimes(3);
    expect(p.onDrop).toHaveBeenNthCalledWith(1, ['e1'], 't');
    expect(p.onDrop).toHaveBeenNthCalledWith(2, [], 't');

    const category = screen.getByRole('button', { name: 'Pilne' });
    fireEvent.drop(category, dropData([mime], JSON.stringify(['e1'])));
    expect(p.onDropCategory).toHaveBeenCalledWith('pilne', ['e1']);
    fireEvent.click(category);
    expect(p.onCategory).toHaveBeenCalledWith('Pilne');

    fireEvent.drop(screen.getByRole('button', { name: t.tasks }), dropData([mime], JSON.stringify(['e1'])));
    fireEvent.drop(
      screen.getByRole('button', { name: t.calendar }),
      dropData([mime], JSON.stringify(['e2'])),
    );
    fireEvent.dragOver(screen.getByRole('button', { name: t.calendar }), dropData([mime], ''));
    expect(p.onDropToModule).toHaveBeenNthCalledWith(1, 'tasks', ['e1']);
    expect(p.onDropToModule).toHaveBeenNthCalledWith(2, 'calendar', ['e2']);
  });

  it('shows no folders and no categories in the other modules or without categories', () => {
    const view = render(<Sidebar {...props({ module: 'settings' })} />);
    expect(screen.queryByRole('navigation', { name: t.folders })).toBeNull();
    view.unmount();
    render(<Sidebar {...props({ categories: [] })} />);
    expect(screen.queryByRole('navigation', { name: t.categories })).toBeNull();
  });
});

describe('theme', () => {
  it('applies and remembers the theme, tolerating missing storage', () => {
    document.documentElement.dataset['theme'] = 'midnight';
    render(<ThemeSwitcher labels={themeLabels(t)} />);
    const select = screen.getByRole('combobox');
    expect((select as HTMLSelectElement).value).toBe('midnight');
    expect(currentTheme()).toBe('dark');
    fireEvent.change(select, { target: { value: 'light' } });
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(localStorage.getItem('nm-theme')).toBe('light');
    expect(currentTheme()).toBe('light');
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    applyTheme('amoled');
    expect(document.documentElement.dataset['theme']).toBe('amoled');
    setItem.mockRestore();
    cleanup();
    document.documentElement.dataset['theme'] = 'sepia';
    render(<ThemeSwitcher labels={themeLabels(t)} />);
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('light');
  });
});

function actions(overrides: Partial<ReaderActions> = {}): ReaderActions {
  return {
    archive: vi.fn(),
    remove: vi.fn(),
    spam: vi.fn(),
    toggleFlag: vi.fn(),
    setFollowUp: vi.fn(),
    togglePin: vi.fn(),
    markUnread: vi.fn(),
    toggleCategory: vi.fn(),
    snooze: vi.fn(),
    reportPhishing: vi.fn(),
    reply: vi.fn(),
    forward: vi.fn(),
    sendReceipt: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
}

const earlier = {
  ...email,
  id: 'e0',
  receivedAt: '2026-09-29T10:00:00Z',
  from: [{ name: 'Ewa', email: 'ewa@example.com' }],
  attachments: [],
} as Email;

function reader(thread: Email[], offline = false) {
  return { conversation: vi.fn(() => Promise.resolve({ value: thread, offline })) };
}

function stubFetch(blocked = '0', source = 'Received: from x') {
  const fetchMock = vi.fn((_url: unknown, init?: RequestInit) =>
    Promise.resolve(
      init?.method === 'HEAD'
        ? new Response(null, { headers: { 'x-nexus-blocked-remote': blocked } })
        : new Response(source),
    ),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderReader(
  overrides: Partial<Parameters<typeof ReaderPane>[0]> = {},
  thread: Email[] = [earlier, email],
) {
  const handlers = actions();
  const view = render(
    <ReaderPane
      t={t}
      email={email}
      reader={reader(thread)}
      accountId="acc"
      categories={[{ id: 'pilne', name: 'Pilne', color: 'red' }]}
      locale="pl-PL"
      now={new Date('2026-10-11T10:00:00')}
      online
      receiptPolicy="ask"
      actions={handlers}
      {...overrides}
    />,
  );
  return { handlers, view };
}

describe('reader', () => {
  it('shows the conversation with the newest message open and the earlier ones collapsed', async () => {
    stubFetch('2');
    document.documentElement.dataset['theme'] = 'dark';
    renderReader();
    expect(screen.getByRole('heading', { name: 'Plan' })).toBeTruthy();
    await screen.findByText('plik.pdf');
    expect(screen.getByText('20 KB')).toBeTruthy();
    const frames = screen.getAllByTitle('Plan');
    expect(frames).toHaveLength(1);
    expect(frames[0]!.getAttribute('src')).toBe('/api/render?account=acc&email=e1&theme=dark');
    const earlierButton = screen.getByRole('button', { name: /Ewa <ewa@example.com>/ });
    expect(earlierButton.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(earlierButton);
    expect(earlierButton.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByTitle('Plan')).toHaveLength(2);
    fireEvent.click(earlierButton);
    expect(screen.getAllByTitle('Plan')).toHaveLength(1);
    fireEvent.click(screen.getByText(t.expandAll));
    expect(screen.getAllByTitle('Plan')).toHaveLength(2);
    fireEvent.click(screen.getByText(t.collapseAll));
    expect(screen.getAllByTitle('Plan')).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: t.reply }).length).toBeGreaterThan(1);
  });

  it('reveals remote images only on request', async () => {
    stubFetch('2');
    renderReader({}, [email]);
    fireEvent.click(await screen.findByText(t.showImages));
    expect(screen.getByTitle('Plan').getAttribute('src')).toContain('&remote=1');
    await waitFor(() => {
      expect(screen.queryByText(t.showImages)).toBeNull();
    });
  });

  it('acts on the open message from the toolbar', async () => {
    stubFetch();
    const { handlers } = renderReader(
      { email: { ...email, keywords: { $flagged: true, $pinned: true } } as Email },
      [email],
    );
    await screen.findByText('plik.pdf');
    const toolbar = screen.getByRole('toolbar', { name: t.messageActions });
    for (const label of [
      t.reply,
      t.replyAll,
      t.forward,
      t.archive,
      t.spam,
      t.delete,
      t.flag,
      t.unpin,
      t.markUnread,
    ])
      fireEvent.click(within(toolbar).getByRole('button', { name: label }));
    expect(handlers.reply).toHaveBeenNthCalledWith(1, email, false);
    expect(handlers.reply).toHaveBeenNthCalledWith(2, email, true);
    expect(handlers.forward).toHaveBeenCalledWith(email);
    for (const name of ['archive', 'spam', 'remove', 'toggleFlag', 'togglePin', 'markUnread'] as const)
      expect(handlers[name]).toHaveBeenCalledTimes(1);
    expect(within(toolbar).getByRole('button', { name: t.flag }).getAttribute('aria-pressed')).toBe('true');
  });

  it('sets a follow-up from the menu, with a chosen date, and clears it', async () => {
    stubFetch();
    const { handlers } = renderReader({ email: { ...email, keywords: { $flagged: true } } as Email }, [
      email,
    ]);
    await screen.findByText('plik.pdf');
    const choose = (menu: string, item: string) => {
      fireEvent.click(screen.getByRole('button', { name: menu }));
      fireEvent.click(screen.getByRole('menuitem', { name: item }));
    };
    choose(t.followUp, t.followToday);
    choose(t.followUp, t.followTomorrow);
    choose(t.followUp, t.followNextWeek);
    choose(t.followUp, t.followNone);
    expect(vi.mocked(handlers.setFollowUp).mock.calls.map((call) => call[0])).toEqual([
      '2026-10-11',
      '2026-10-12',
      '2026-10-18',
      null,
    ]);
    choose(t.followUp, t.followPick);
    fireEvent.change(screen.getByLabelText(t.followDate), { target: { value: '2026-10-20' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(handlers.setFollowUp).toHaveBeenLastCalledWith('2026-10-20');
    expect(screen.queryByLabelText(t.followDate)).toBeNull();
    choose(t.followUp, t.followPick);
    fireEvent.click(screen.getByRole('button', { name: t.cancel }));
    expect(screen.queryByLabelText(t.followDate)).toBeNull();
  });

  it('assigns categories and snoozes from menus', async () => {
    stubFetch();
    const { handlers } = renderReader({ now: new Date('2026-10-12T10:00:00') }, [email]);
    await screen.findByText('plik.pdf');
    fireEvent.click(screen.getByRole('button', { name: t.categories }));
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Pilne' }));
    expect(handlers.toggleCategory).toHaveBeenCalledWith('pilne');
    fireEvent.click(screen.getByRole('button', { name: t.snooze }));
    fireEvent.click(screen.getAllByRole('menuitem')[1]!);
    const at = vi.mocked(handlers.snooze).mock.calls[0]![0];
    expect(at).toBeInstanceOf(Date);
    expect(at.getDate()).toBe(13);
  });

  it('prints, shows the source, downloads the message and reports phishing from the more menu', async () => {
    const fetchMock = stubFetch('0', 'Received: from mx\nSubject: Plan');
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const { handlers } = renderReader({}, [email]);
    await screen.findByText('plik.pdf');
    const more = (item: string) => {
      fireEvent.click(screen.getByRole('button', { name: t.more }));
      fireEvent.click(screen.getByRole('menuitem', { name: item }));
    };
    more(t.print);
    expect(open.mock.calls[0]![0]).toBe('/api/render?account=acc&email=e1&print=1&lang=pl');
    more(t.downloadEml);
    expect(click).toHaveBeenCalled();
    more(t.reportPhishing);
    expect(handlers.reportPhishing).toHaveBeenCalled();
    more(t.viewSource);
    expect(await screen.findByText(/Received: from mx/)).toBeTruthy();
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes('/jmap/download/acc/b1/message.eml')),
    ).toBe(true);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('offers a task and an event of the message when the account has a calendar, and the assistant when present', async () => {
    stubFetch();
    const createTask = vi.fn();
    const createEvent = vi.fn();
    const assistant = vi.fn<(emails: Email[]) => void>();
    renderReader({ actions: actions({ createTask, createEvent, assistant }) }, [earlier, email]);
    await screen.findByText('plik.pdf');
    const more = (item: string) => {
      fireEvent.click(screen.getByRole('button', { name: t.more }));
      fireEvent.click(screen.getByRole('menuitem', { name: item }));
    };
    more(t.createTask);
    more(t.createEvent);
    more(t.assistant);
    expect(createTask).toHaveBeenCalled();
    expect(createEvent).toHaveBeenCalled();
    expect(assistant.mock.calls[0]![0].map((message) => message.id)).toEqual(['e0', 'e1']);
  });

  it('warns about a sender that may be forged and lets the reader report it', async () => {
    stubFetch();
    const forged = { ...email, 'header:Authentication-Results:asText:all': ['mx; dmarc=fail'] } as Email;
    const { handlers } = renderReader({ email: forged }, [forged]);
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText(t.warnTitle)).toBeTruthy();
    expect(within(alert).getByText(t.warnDmarc)).toBeTruthy();
    fireEvent.click(within(alert).getByRole('button', { name: t.reportPhishing }));
    expect(handlers.reportPhishing).toHaveBeenCalled();
  });

  it('shows importance and a reply address that differs from the sender', async () => {
    stubFetch();
    const urgent = {
      ...email,
      replyTo: [{ name: null, email: 'inny@example.com' }],
      'header:Importance:asText': 'High',
    } as Email;
    renderReader({ email: urgent }, [urgent]);
    expect(await screen.findByText(t.importanceHigh)).toBeTruthy();
    expect(screen.getByText(`${t.replyTo}: inny@example.com`)).toBeTruthy();
    cleanup();
    const low = { ...email, 'header:X-Priority:asText': '5' } as Email;
    renderReader({ email: low }, [low]);
    expect(await screen.findByText(t.importanceLow)).toBeTruthy();
  });

  it('asks for a read receipt, sends it on request, declines, or answers on its own', async () => {
    stubFetch();
    const asked = { ...email, 'header:Disposition-Notification-To:asText': 'anna@example.com' } as Email;
    const view = renderReader({}, [asked]);
    fireEvent.click(await screen.findByRole('button', { name: t.receiptSend }));
    expect(view.handlers.sendReceipt).toHaveBeenCalledWith(asked);
    expect(screen.queryByText(t.receiptRequested)).toBeNull();
    cleanup();

    const refusing = vi.fn(() => Promise.reject(new Error('no')));
    renderReader({ actions: actions({ sendReceipt: refusing }) }, [asked]);
    fireEvent.click(await screen.findByRole('button', { name: t.receiptSend }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.receiptFailed);
    expect(refusing).toHaveBeenCalled();
    cleanup();

    renderReader({}, [asked]);
    fireEvent.click(await screen.findByRole('button', { name: t.receiptDecline }));
    expect(screen.queryByText(t.receiptRequested)).toBeNull();
    cleanup();

    const automatic = renderReader({ receiptPolicy: 'always' }, [asked]);
    await waitFor(() => {
      expect(automatic.handlers.sendReceipt).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByText(t.receiptRequested)).toBeNull();
    cleanup();

    const never = renderReader({ receiptPolicy: 'never' }, [asked]);
    await screen.findByText('plik.pdf');
    expect(screen.queryByText(t.receiptRequested)).toBeNull();
    expect(never.handlers.sendReceipt).not.toHaveBeenCalled();
    cleanup();

    const sentAlready = { ...asked, keywords: { $mdnsent: true } } as Email;
    renderReader({}, [sentAlready]);
    await screen.findByText('plik.pdf');
    expect(screen.queryByText(t.receiptRequested)).toBeNull();
  });

  it('says so when it reads the saved copy, and when the message cannot be read at all', async () => {
    stubFetch();
    renderReader({ reader: reader([email], true) }, [email]);
    expect(await screen.findByText(t.readingOffline)).toBeTruthy();
    cleanup();
    renderReader({ reader: { conversation: vi.fn(() => Promise.reject(new Error('x'))) } });
    expect((await screen.findByRole('alert')).textContent).toBe(t.messageUnavailable);
  });

  it('renders the saved message itself when the server cannot be reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    );
    const stored = {
      ...email,
      htmlBody: [
        {
          partId: 'h',
          type: 'text/html',
          blobId: null,
          size: 1,
          name: null,
          charset: null,
          disposition: null,
          cid: null,
        },
      ],
      bodyValues: { h: { value: '<p>Z kopii</p><img src="https://x.example/p.png">' } },
    } as unknown as Email;
    renderReader({}, [stored]);
    await waitFor(() => {
      expect(screen.getByTitle('Plan').getAttribute('srcdoc')).toContain('Z kopii');
    });
    expect(screen.getByTitle('Plan').getAttribute('srcdoc')).not.toContain('x.example/p.png');
    cleanup();
    renderReader({}, [email]);
    await waitFor(() => {
      expect(screen.getByTitle('Plan').getAttribute('srcdoc')).toContain('Cześć');
    });
  });

  it('shows a back button on narrow screens and offers no print or source offline', async () => {
    stubFetch();
    const onBack = vi.fn();
    renderReader({ onBack, online: false }, [email]);
    fireEvent.click(await screen.findByRole('button', { name: t.back }));
    expect(onBack).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: t.more }));
    expect(screen.getByRole('menuitem', { name: t.print }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('menuitem', { name: t.viewSource }).hasAttribute('disabled')).toBe(true);
  });

  it('lists categories and the follow-up date of the message', async () => {
    stubFetch();
    const marked = { ...email, keywords: { '$label-pilne': true, '$due-2026-10-01': true } } as Email;
    renderReader({ email: marked }, [marked]);
    await screen.findByText('plik.pdf');
    expect(screen.getAllByText('Pilne').length).toBeGreaterThan(0);
    expect(screen.getByText(`${t.followOverdue} 2026-10-01`)).toBeTruthy();
    cleanup();
    const upcoming = { ...email, keywords: { '$due-2026-12-01': true } } as Email;
    renderReader({ email: upcoming }, [upcoming]);
    expect(await screen.findByText(`${t.followDue} 2026-12-01`)).toBeTruthy();
  });
});

describe('accessibility (axe, WCAG 2.2 AA)', () => {
  it('finds no violations in the folder tree, the theme switcher and the reader', async () => {
    stubFetch();
    const sidebar = render(<Sidebar {...sidebarProps()} />);
    expect(await accessibilityViolations(sidebar.container)).toEqual([]);
    cleanup();
    const theme = render(<ThemeSwitcher labels={themeLabels(t)} />);
    expect(await accessibilityViolations(theme.container)).toEqual([]);
    cleanup();
    const { view } = renderReader();
    await screen.findByText('plik.pdf');
    expect(await accessibilityViolations(view.container)).toEqual([]);
  }, 30_000);
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
