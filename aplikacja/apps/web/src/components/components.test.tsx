// @vitest-environment jsdom
import type { Email, Identity, Mailbox } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { ComposePanel, seedFields, withSignature } from './compose-panel';
import { bodyText, currentTheme, ReaderPane } from './reader-pane';
import { Sidebar } from './sidebar';
import { applyTheme, ThemeSwitcher } from './theme-switcher';

afterEach(cleanup);

const t = messages('pl');

function mailbox(id: string, role: Mailbox['role'], name: string, unread = 0, sortOrder = 0): Mailbox {
  return {
    id,
    name,
    role,
    parentId: null,
    sortOrder,
    totalEmails: 0,
    unreadEmails: unread,
    totalThreads: 0,
    unreadThreads: 0,
    isSubscribed: true,
    myRights: {} as Mailbox['myRights'],
  };
}

const email: Email = {
  id: 'e1',
  blobId: 'b1',
  threadId: 't1',
  mailboxIds: { inbox: true },
  keywords: {},
  size: 10,
  receivedAt: '2026-09-30T10:00:00Z',
  messageId: ['<m1@x>'],
  inReplyTo: null,
  references: null,
  sender: null,
  from: [{ name: 'Anna', email: 'anna@example.com' }],
  to: [{ name: null, email: 'jan@example.com' }],
  cc: [{ name: null, email: 'ola@example.com' }],
  bcc: null,
  replyTo: null,
  subject: 'Plan',
  sentAt: '2026-09-30T10:00:00Z',
  hasAttachment: true,
  preview: 'podgląd',
  bodyValues: { '1': { value: 'Cześć', isEncodingProblem: false, isTruncated: false } },
  textBody: [
    {
      partId: '1',
      blobId: null,
      size: 5,
      name: null,
      type: 'text/plain',
      charset: null,
      disposition: null,
      cid: null,
    },
  ],
  htmlBody: [],
  attachments: [
    {
      partId: '2',
      blobId: 'a1',
      size: 5,
      name: 'plik.pdf',
      type: 'application/pdf',
      charset: null,
      disposition: 'attachment',
      cid: null,
    },
  ],
} as unknown as Email;

describe('sidebar', () => {
  it('orders system folders first and handles open, compose and drop', () => {
    const onOpen = vi.fn();
    const onCompose = vi.fn();
    const onDrop = vi.fn();
    render(
      <Sidebar
        t={t}
        mailboxes={[
          mailbox('b', null, 'Projekty'),
          mailbox('a', null, 'Archiwalne', 0, 0),
          mailbox('t', 'trash', 'Kosz'),
          mailbox('i', 'inbox', 'Odebrane', 3),
        ]}
        current="i"
        onOpen={onOpen}
        onCompose={onCompose}
        onDrop={onDrop}
      />,
    );
    const names = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(names).toEqual(['Odebrane3', 'Kosz', 'Archiwalne', 'Projekty']);
    fireEvent.click(screen.getByText(t.compose));
    fireEvent.click(screen.getByText('Kosz'));
    expect(onCompose).toHaveBeenCalled();
    expect(onOpen).toHaveBeenCalledWith('t');
    const target = screen.getByText('Kosz').closest('button')!;
    const data = (types: string[], value: string) => ({ dataTransfer: { types, getData: () => value } });
    const over = fireEvent.dragOver(target, data(['application/x-nexus-emails'], ''));
    expect(over).toBe(false);
    expect(fireEvent.dragOver(target, data(['text/plain'], ''))).toBe(true);
    fireEvent.drop(target, data(['application/x-nexus-emails'], JSON.stringify(['e1', 5])));
    fireEvent.drop(target, data(['application/x-nexus-emails'], '{"x":1}'));
    fireEvent.drop(target, data(['application/x-nexus-emails'], ''));
    expect(onDrop).toHaveBeenCalledTimes(2);
    expect(onDrop).toHaveBeenCalledWith(['e1'], 't');
  });
});

describe('theme', () => {
  it('applies and remembers the theme, tolerating missing storage', () => {
    document.documentElement.dataset['theme'] = 'midnight';
    render(<ThemeSwitcher t={t} />);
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
    render(<ThemeSwitcher t={t} />);
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('light');
  });
});

describe('reader', () => {
  it('shows the message, loads the full body and reveals remote images on request', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(new Response(null, { headers: { 'x-nexus-blocked-remote': '2' } })),
    );
    vi.stubGlobal('fetch', fetchMock);
    const handlers = {
      onArchive: vi.fn(),
      onDelete: vi.fn(),
      onSpam: vi.fn(),
      onFlag: vi.fn(),
      onUnread: vi.fn(),
      onReply: vi.fn(),
      onForward: vi.fn(),
    };
    const earlier = { ...email, id: 'e0', from: [{ name: 'Ewa', email: 'ewa@example.com' }] } as Email;
    const api = {
      accountId: 'acc',
      emails: vi.fn(() => Promise.resolve({ list: [email] } as never)),
      conversation: vi.fn(() => Promise.resolve([earlier, email])),
    };
    document.documentElement.dataset['theme'] = 'dark';
    render(<ReaderPane t={t} email={email} api={api} {...handlers} />);
    expect(screen.getByRole('heading', { name: 'Plan' })).toBeTruthy();
    expect(screen.getByTitle('Plan').getAttribute('src')).toBe('/api/render?account=acc&email=e1&theme=dark');
    await screen.findByText('plik.pdf');
    await screen.findByText(t.showImages);
    expect(await screen.findByText(`${t.conversation} (2)`)).toBeTruthy();
    expect(screen.getByText('Ewa <ewa@example.com>')).toBeTruthy();
    expect(api.conversation).toHaveBeenCalledWith(email.threadId);
    fireEvent.click(screen.getByText(t.reply));
    fireEvent.click(screen.getByText(t.replyAll));
    fireEvent.click(screen.getByText(t.forward));
    for (const label of [t.archive, t.spam, t.delete, t.flag, t.markUnread])
      fireEvent.click(screen.getByText(label));
    expect(handlers.onReply).toHaveBeenCalledWith(email, true);
    expect(handlers.onForward).toHaveBeenCalledWith(email);
    expect(handlers.onArchive).toHaveBeenCalled();
    expect(handlers.onUnread).toHaveBeenCalled();
    fireEvent.click(screen.getByText(t.showImages));
    expect(screen.getByTitle('Plan').getAttribute('src')).toContain('&remote=1');
    await waitFor(() => {
      expect(screen.queryByText(t.showImages)).toBeNull();
    });
    vi.unstubAllGlobals();
  });

  it('handles a message without subject, copies, attachments or blocked images', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(null))),
    );
    const bare = {
      ...email,
      subject: null,
      cc: null,
      from: null,
      to: null,
      attachments: [{ ...email.attachments[0], name: null, blobId: null }],
    } as unknown as Email;
    const empty = {
      accountId: 'acc',
      emails: vi.fn(() => Promise.resolve({ list: [] } as never)),
      conversation: vi.fn(() => Promise.resolve([bare])),
    };
    const noop = vi.fn();
    const props = {
      t,
      onArchive: noop,
      onDelete: noop,
      onSpam: noop,
      onFlag: noop,
      onUnread: noop,
      onReply: noop,
      onForward: noop,
    };
    const view = render(<ReaderPane {...props} email={bare} api={empty} />);
    expect(screen.getByRole('heading').textContent).toBe(t.noSubject);
    await waitFor(() => {
      expect(empty.emails).toHaveBeenCalled();
    });
    fireEvent.click(screen.getByText(t.reply));
    fireEvent.click(screen.getByText(t.replyAll));
    fireEvent.click(screen.getByText(t.forward));
    expect(noop).not.toHaveBeenCalled();
    // Switching messages before the previous one loaded ignores the stale answer.
    const full = {
      accountId: 'acc',
      emails: vi.fn(() => Promise.resolve({ list: [bare] } as never)),
      conversation: vi.fn(() => Promise.resolve([])),
    };
    view.rerender(<ReaderPane {...props} email={{ ...bare, id: 'e2' }} api={full} />);
    view.rerender(<ReaderPane {...props} email={{ ...bare, id: 'e3' }} api={full} />);
    expect(await screen.findByText('application/pdf')).toBeTruthy();
    expect(screen.getByText('application/pdf').getAttribute('href')).toBe(
      '/jmap/download/acc//attachment?accept=application%2Fpdf',
    );
    expect(screen.queryByText(t.conversation, { exact: false })).toBeNull();
    view.unmount();
    vi.unstubAllGlobals();
  });

  it('extracts plain text or falls back to the preview', () => {
    expect(bodyText(email)).toBe('Cześć');
    expect(bodyText({ ...email, textBody: [{ partId: null } as never, { partId: '9' } as never] })).toBe(
      'podgląd',
    );
  });
});

describe('signature', () => {
  it('goes under the new text and above the quote, only when set', () => {
    expect(withSignature('\n\n> cytat', 'Jan Kowalski\nDanaco')).toBe(
      '\n\n-- \nJan Kowalski\nDanaco\n\n> cytat',
    );
    expect(withSignature('', '  ')).toBe('');
  });

  it('is added when the composer opens with the first identity', async () => {
    const identity = {
      id: 'i1',
      name: 'Jan',
      email: 'jan@example.com',
      replyTo: null,
      bcc: null,
      textSignature: 'Jan',
      htmlSignature: '',
      mayDelete: false,
    };
    render(
      <ComposePanel
        t={t}
        seed={{}}
        composer={{} as never}
        identities={() => Promise.resolve([identity])}
        onClose={vi.fn()}
        onSent={vi.fn()}
        onUndone={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect((screen.getByRole('textbox', { name: t.compose }) as HTMLTextAreaElement).value).toBe(
        '\n\n-- \nJan',
      );
    });
  });
});

describe('attachments', () => {
  it('uploads, lists and removes attachments and reports failed uploads', async () => {
    const identity = {
      id: 'i1',
      name: 'Jan',
      email: 'jan@example.com',
      replyTo: null,
      bcc: null,
      textSignature: '',
      htmlSignature: '',
      mayDelete: false,
    };
    let failures = 1;
    const upload = vi.fn((file: File) =>
      file.name === 'zly.bin' && failures-- > 0
        ? Promise.reject(new Error('too large'))
        : Promise.resolve({ blobId: `b-${file.name}`, type: 'text/plain', name: file.name, size: file.size }),
    );
    const send = vi.fn(() => Promise.resolve({ submissionId: 's', releaseAt: new Date() }));
    render(
      <ComposePanel
        t={t}
        seed={{}}
        composer={{ saveDraft: vi.fn(), send, undo: vi.fn() } as never}
        identities={() => Promise.resolve([identity])}
        onClose={vi.fn()}
        onSent={vi.fn()}
        onUndone={vi.fn()}
        upload={upload}
      />,
    );
    await screen.findByText('Jan <jan@example.com>');
    const picker = screen.getByLabelText(t.attach);
    fireEvent.change(picker, { target: { files: [new File(['a'], 'a.txt'), new File(['b'], 'b.txt')] } });
    expect(await screen.findByText('a.txt')).toBeTruthy();
    expect(screen.getByText('b.txt')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: `${t.removeAttachment} a.txt` }));
    expect(screen.queryByText('a.txt')).toBeNull();
    fireEvent.change(picker, { target: { files: [new File(['x'], 'zly.bin')] } });
    expect((await screen.findByRole('alert')).textContent).toContain(t.attachFailed);
    fireEvent.click(screen.getByRole('button', { name: t.retry }));
    expect(await screen.findByText('zly.bin')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: `${t.removeAttachment} zly.bin` }));
    fireEvent.change(picker, { target: { files: null } });

    fireEvent.change(screen.getAllByRole('textbox')[0]!, { target: { value: 'anna@example.com' } });
    fireEvent.click(screen.getByText(t.send));
    await waitFor(() => {
      expect(send).toHaveBeenCalled();
    });
    expect((send.mock.calls[0] as unknown as [{ attachments: unknown[] }])[0].attachments).toEqual([
      { blobId: 'b-b.txt', type: 'text/plain', name: 'b.txt', size: 1 },
    ]);
  });
});

describe('compose', () => {
  const identities: Identity[] = [
    {
      id: 'i1',
      name: 'Jan',
      email: 'jan@example.com',
      replyTo: null,
      bcc: null,
      textSignature: '',
      htmlSignature: '',
      mayDelete: false,
    },
  ];

  it('seeds new messages, replies and forwards', () => {
    expect(seedFields({}, 'i1')).toEqual({
      identityId: 'i1',
      to: '',
      cc: '',
      bcc: '',
      subject: '',
      text: '',
    });
    const reply = seedFields({ replyTo: email, all: true, own: ['jan@example.com'] }, 'i1');
    expect(reply).toMatchObject({
      to: 'Anna <anna@example.com>',
      cc: 'ola@example.com',
      subject: 'Re: Plan',
      inReplyTo: ['<m1@x>'],
    });
    expect(reply.text).toContain('> Cześć');
    expect(seedFields({ replyTo: email }, 'i1').cc).toBe('');
    const forward = seedFields({ forward: email }, 'i1');
    expect(forward.subject).toBe('Fwd: Plan');
    expect(forward.text).toContain('From: Anna <anna@example.com>');
  });

  function composerDouble(fail = false, undone = true) {
    return {
      saveDraft: vi.fn(() => Promise.resolve('d1')),
      send: vi.fn(() =>
        fail
          ? Promise.reject(new Error('x'))
          : Promise.resolve({ submissionId: 's1', releaseAt: new Date() }),
      ),
      undo: vi.fn(() => Promise.resolve(undone)),
    };
  }

  it('validates, autosaves, sends with undo and schedules', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const composer = composerDouble();
    const onClose = vi.fn();
    const onSent = vi.fn();
    const onUndone = vi.fn();
    const load = () => Promise.resolve(identities);
    render(
      <ComposePanel
        t={t}
        seed={{}}
        composer={composer as never}
        identities={load}
        onClose={onClose}
        onSent={onSent}
        onUndone={onUndone}
      />,
    );
    await screen.findByText('Jan <jan@example.com>');
    fireEvent.click(screen.getByText(t.send));
    expect(screen.getByRole('alert').textContent).toBe(t.recipientsInvalid);
    const [to] = screen.getAllByRole('textbox');
    fireEvent.change(to!, { target: { value: 'zly' } });
    fireEvent.submit(screen.getByText(t.send).closest('form')!);
    expect(screen.getByRole('alert').textContent).toContain('zly');
    fireEvent.change(to!, { target: { value: 'anna@example.com' } });
    fireEvent.change(screen.getAllByRole('textbox')[3]!, { target: { value: 'Temat' } });
    await vi.advanceTimersByTimeAsync(2500);
    expect(composer.saveDraft).toHaveBeenCalled();
    await screen.findByText(t.draftSaved);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Enter', ctrlKey: true });
    await waitFor(() => {
      expect(onSent).toHaveBeenCalled();
    });
    expect(onClose).toHaveBeenCalled();
    const undo = onSent.mock.calls[0]![0] as () => void;
    undo();
    await waitFor(() => {
      expect(onUndone).toHaveBeenCalled();
    });
    fireEvent.change(screen.getByLabelText(t.sendLater), { target: { value: '2026-10-01T09:00' } });
    expect(composer.send).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText(t.schedule));
    await waitFor(() => {
      expect(composer.send).toHaveBeenCalledTimes(2);
    });
    expect(composer.send.mock.calls[1]).toEqual([expect.anything(), 'i1', new Date('2026-10-01T09:00')]);
    fireEvent.change(screen.getByLabelText(t.sendLater), { target: { value: '' } });
    expect(screen.getByText(t.send)).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'i1' } });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Enter' });
    fireEvent.click(screen.getByText(t.discard));
    expect(onClose).toHaveBeenCalledTimes(4);
    vi.useRealTimers();
  });

  it('reports failed sending, failed undo and autosave of invalid forms', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const composer = composerDouble(true, false);
    const onSent = vi.fn();
    render(
      <ComposePanel
        t={t}
        seed={{ forward: email }}
        composer={composer as never}
        identities={() => Promise.resolve([])}
        onClose={vi.fn()}
        onSent={onSent}
        onUndone={vi.fn()}
      />,
    );
    fireEvent.change(screen.getAllByRole('textbox')[0]!, { target: { value: 'anna@example.com' } });
    await vi.advanceTimersByTimeAsync(2500);
    expect(composer.saveDraft).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(t.send));
    expect(screen.getByRole('alert').textContent).toBe(t.recipientsInvalid);
    cleanup();
    render(
      <ComposePanel
        t={t}
        seed={{}}
        composer={composer as never}
        identities={() => Promise.resolve(identities)}
        onClose={vi.fn()}
        onSent={onSent}
        onUndone={vi.fn()}
      />,
    );
    await screen.findByText('Jan <jan@example.com>');
    fireEvent.change(screen.getAllByRole('textbox')[0]!, { target: { value: 'anna@example.com' } });
    fireEvent.click(screen.getByText(t.send));
    expect(await screen.findByText(t.sendFailed)).toBeTruthy();
    const ok = composerDouble(false, false);
    const onUndone = vi.fn();
    cleanup();
    render(
      <ComposePanel
        t={t}
        seed={{}}
        composer={ok as never}
        identities={() => Promise.resolve(identities)}
        onClose={vi.fn()}
        onSent={onSent}
        onUndone={onUndone}
      />,
    );
    await screen.findByText('Jan <jan@example.com>');
    fireEvent.change(screen.getAllByRole('textbox')[0]!, { target: { value: 'anna@example.com' } });
    fireEvent.click(screen.getByText(t.send));
    await waitFor(() => {
      expect(onSent).toHaveBeenCalled();
    });
    (onSent.mock.calls[0]![0] as () => void)();
    await waitFor(() => {
      expect(ok.undo).toHaveBeenCalled();
    });
    expect(onUndone).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});

describe('address suggestions', () => {
  it('formats contact addresses and offers them while typing a recipient', async () => {
    const { suggestAddresses } = await import('./mail-app');
    const contacts = {
      search: vi.fn(() =>
        Promise.resolve([
          {
            id: 'c1',
            addressBookIds: {},
            name: { full: 'Anna Nowak' },
            emails: { e: { address: 'anna@example.com' } },
          },
          { id: 'c2', addressBookIds: {}, emails: { e: { address: 'biuro@example.com' } } },
          { id: 'c3', addressBookIds: {} },
        ]),
      ),
    };
    expect(await suggestAddresses(contacts, 'an')).toEqual([
      'Anna Nowak <anna@example.com>',
      'biuro@example.com',
    ]);

    const suggest = vi.fn(() => Promise.resolve(['Anna Nowak <anna@example.com>']));
    const view = render(
      <ComposePanel
        t={t}
        seed={{}}
        composer={{ saveDraft: vi.fn(), send: vi.fn(), undo: vi.fn() } as never}
        identities={() => Promise.resolve([])}
        onClose={vi.fn()}
        onSent={vi.fn()}
        onUndone={vi.fn()}
        suggest={suggest}
      />,
    );
    const to = screen.getAllByRole('combobox')[1]!;
    fireEvent.change(to, { target: { value: 'x@example.com, a' } });
    expect(suggest).not.toHaveBeenCalled();
    fireEvent.change(to, { target: { value: 'x@example.com, an' } });
    expect(suggest).toHaveBeenCalledWith('an');
    await waitFor(() => {
      expect(view.container.querySelector('#nm-contacts option')?.getAttribute('value')).toBe(
        'Anna Nowak <anna@example.com>',
      );
    });
    view.unmount();
  });
});
