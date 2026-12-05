// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/compose-panel.test.tsx
// Responsibility:   Implements compose-panel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { type Email, type Identity, JmapNetworkError, type MailTemplate } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UploadJob } from '../client/uploads';
import { messages } from '../i18n/messages';
import { ComposePanel, type ComposePanelProps } from './compose-panel';
import { setSignature } from './rich-editor';
import { email, identity } from './test-support/fixtures';

vi.mock('./rich-editor', async () => {
  const react = await import('react');
  interface FakeProps {
    t: Record<string, string>;
    initialHtml: string;
    editorRef: { current: unknown };
    onChange: () => void;
  }
  return {
    setSignature: vi.fn(),
    RichEditor: ({ t, initialHtml, editorRef, onChange }: FakeProps) => {
      const state = react.useRef({ html: initialHtml });
      editorRef.current = {
        getHTML: () => state.current.html,
        chain: () => ({
          focus: () => ({
            insertContent: (content: string) => {
              state.current.html += content;
              return { run: () => true };
            },
          }),
        }),
      };
      return react.createElement('textarea', {
        'aria-label': t['messageBody'],
        defaultValue: '',
        onChange: (event: { target: { value: string } }) => {
          state.current.html = `<p>${event.target.value}</p>`;
          onChange();
        },
      });
    },
  };
});

const t = messages('pl');

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

const boss: Identity = {
  ...identity,
  id: 'i2',
  name: 'Szef',
  email: 'szef@example.com',
  htmlSignature: '<p>Szef firmy</p>',
};
const withSignature: Identity = { ...identity, textSignature: 'Jan' };

function uploadsDouble(jobs: UploadJob[] = []) {
  return {
    subscribe: () => () => undefined,
    snapshot: () => jobs,
    add: vi.fn(),
    retry: vi.fn(),
    remove: vi.fn(),
  };
}

function setup(overrides: Partial<ComposePanelProps> = {}, composerOverrides: Record<string, unknown> = {}) {
  const composer = {
    saveDraft: vi.fn(() => Promise.resolve('d1')),
    send: vi.fn(() => Promise.resolve({ submissionId: 's1', releaseAt: new Date() })),
    undo: vi.fn(() => Promise.resolve(true)),
    discard: vi.fn(() => Promise.resolve()),
    canUndo: true,
    ...composerOverrides,
  };
  const uploads = uploadsDouble();
  const props = {
    t,
    locale: 'pl-PL',
    seed: {},
    composer,
    identities: () => Promise.resolve([identity, boss]),
    templates: null,
    uploads,
    uploadBlob: vi.fn(() =>
      Promise.resolve({ blobId: 'bu', type: 'image/png', name: 'image-1.png', size: 3 }),
    ),
    blobUrl: (blobId: string, name: string) => `/jmap/download/acc/${blobId}/${name}`,
    online: true,
    queue: vi.fn(() => Promise.resolve()),
    onClose: vi.fn(),
    onSent: vi.fn(),
    onQueued: vi.fn(),
    onUndone: vi.fn(),
    ...overrides,
  } as unknown as Omit<ComposePanelProps, 'composer' | 'uploads'> & {
    composer: typeof composer;
    uploads: typeof uploads;
    queue: ReturnType<typeof vi.fn>;
    onClose: ReturnType<typeof vi.fn>;
    onSent: ReturnType<typeof vi.fn>;
    onQueued: ReturnType<typeof vi.fn>;
    onUndone: ReturnType<typeof vi.fn>;
    uploadBlob: ReturnType<typeof vi.fn>;
  };
  render(<ComposePanel {...(props as unknown as ComposePanelProps)} />);
  return props;
}

async function ready() {
  return screen.findByLabelText(t.to);
}

function sentDraft(composer: { send: ReturnType<typeof vi.fn> }, call = 0) {
  return composer.send.mock.calls[call]![0] as Record<string, unknown>;
}

describe('composing a message', () => {
  it('validates, autosaves, sends with undo and schedules', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const props = setup();
    const to = await ready();
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.recipientsInvalid);
    fireEvent.change(to, { target: { value: 'zly' } });
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('zly');
    });
    fireEvent.change(to, { target: { value: 'anna@example.com' } });
    fireEvent.change(screen.getByLabelText(t.subject), { target: { value: 'Temat' } });
    await vi.advanceTimersByTimeAsync(2500);
    expect(props.composer.saveDraft).toHaveBeenCalled();
    await screen.findByText(t.draftSaved);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Enter', ctrlKey: true });
    await waitFor(() => {
      expect(props.onSent).toHaveBeenCalled();
    });
    expect(props.onClose).toHaveBeenCalled();
    (props.onSent.mock.calls[0]![0] as () => void)();
    await waitFor(() => {
      expect(props.onUndone).toHaveBeenCalled();
    });
    fireEvent.change(screen.getByLabelText(t.sendLater), { target: { value: '2026-10-01T09:00' } });
    fireEvent.click(screen.getByRole('button', { name: t.schedule }));
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalledTimes(2);
    });
    expect(props.composer.send.mock.calls[1]).toEqual([
      expect.anything(),
      'i1',
      new Date('2026-10-01T09:00'),
    ]);
    const draft = sentDraft(props.composer);
    expect(draft).toMatchObject({ subject: 'Temat', to: [{ email: 'anna@example.com' }] });
    expect(draft['htmlBody']).toContain('font-family');
    expect(draft['textBody']).toBe('');
  });

  it('sends without an undo option when the undo window is off', async () => {
    const props = setup({}, { canUndo: false });
    fireEvent.change(await ready(), { target: { value: 'anna@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.onSent).toHaveBeenCalledWith(null);
    });
  });

  it('reports a failed send and refuses to send while attachments are still uploading', async () => {
    const failing = setup({}, { send: vi.fn(() => Promise.reject(new Error('refused'))) });
    fireEvent.change(await ready(), { target: { value: 'anna@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    expect(await screen.findByText(t.sendFailed)).toBeTruthy();
    expect(failing.onClose).not.toHaveBeenCalled();
    cleanup();

    const busy = setup({
      uploads: uploadsDouble([
        { id: 'u1', file: new File(['x'], 'a.bin'), state: 'uploading', loaded: 0, total: 1, problem: null },
      ]) as never,
    });
    fireEvent.change(await ready(), { target: { value: 'anna@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    expect(await screen.findByText(t.waitForUploads)).toBeTruthy();
    expect(busy.composer.send).not.toHaveBeenCalled();
  });

  it('keeps the message in the outbox when there is no connection, and when the server cannot be reached', async () => {
    const offline = setup({ online: false });
    fireEvent.change(await ready(), { target: { value: 'anna@example.com' } });
    expect(screen.getByText(t.composeOffline)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.sendLater), { target: { value: '2026-10-01T09:00' } });
    fireEvent.click(screen.getByRole('button', { name: t.schedule }));
    await waitFor(() => {
      expect(offline.onQueued).toHaveBeenCalledWith('send');
    });
    expect(offline.composer.send).not.toHaveBeenCalled();
    expect(offline.queue).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'send',
        identityId: 'i1',
        sendAt: new Date('2026-10-01T09:00').toISOString(),
      }),
    );
    expect(offline.onClose).toHaveBeenCalled();
    cleanup();

    const unreachable = setup(
      {},
      { send: vi.fn(() => Promise.reject(new JmapNetworkError(new TypeError('down')))) },
    );
    fireEvent.change(await ready(), { target: { value: 'anna@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(unreachable.onQueued).toHaveBeenCalledWith('send');
    });
    expect(unreachable.queue).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'send', fields: expect.anything() }),
    );
  });

  it('saves the draft on this device when autosave cannot reach the server', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const props = setup(
      {},
      { saveDraft: vi.fn(() => Promise.reject(new JmapNetworkError(new TypeError('down')))) },
    );
    fireEvent.change(await ready(), { target: { value: 'anna@example.com' } });
    await vi.advanceTimersByTimeAsync(2500);
    await screen.findByText(t.draftSavedLocally);
    expect(props.queue).toHaveBeenCalledWith(expect.objectContaining({ kind: 'draft' }));
  });

  it('does not autosave a form that is not valid yet, and ignores other autosave failures', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const empty = setup();
    fireEvent.change(await ready(), { target: { value: 'zly' } });
    await vi.advanceTimersByTimeAsync(2500);
    expect(empty.composer.saveDraft).not.toHaveBeenCalled();
    cleanup();
    const broken = setup({}, { saveDraft: vi.fn(() => Promise.reject(new Error('quota'))) });
    fireEvent.change(await ready(), { target: { value: 'anna@example.com' } });
    await vi.advanceTimersByTimeAsync(2500);
    expect(broken.queue).not.toHaveBeenCalled();
    expect(screen.queryByText(t.draftSaved)).toBeNull();
  });

  it('saves a changed draft when it is closed, and deletes it when it is discarded', async () => {
    const props = setup();
    fireEvent.change(await ready(), { target: { value: 'anna@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.closeSaveDraft }));
    await waitFor(() => {
      expect(props.onClose).toHaveBeenCalledTimes(1);
    });
    expect(props.composer.saveDraft).toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => {
      expect(props.onClose).toHaveBeenCalledTimes(2);
    });
    fireEvent.click(screen.getByRole('button', { name: t.discard }));
    await waitFor(() => {
      expect(props.onClose).toHaveBeenCalledTimes(3);
    });
    expect(props.composer.discard).toHaveBeenCalled();
  });

  it('closes even when the draft cannot be deleted, and says so when the server refuses', async () => {
    const unreachable = setup(
      {},
      { discard: vi.fn(() => Promise.reject(new JmapNetworkError(new TypeError('x')))) },
    );
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.discard }));
    await waitFor(() => {
      expect(unreachable.onClose).toHaveBeenCalled();
    });
    cleanup();
    const refusing = setup({}, { discard: vi.fn(() => Promise.reject(new Error('forbidden'))) });
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.discard }));
    expect(await screen.findByText(t.sendFailed)).toBeTruthy();
    expect(refusing.onClose).toHaveBeenCalled();
  });

  it('shows what is missing: no loaded identities and a loading state', async () => {
    setup({ identities: () => Promise.resolve([]) });
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect(await screen.findByText(t.noIdentity)).toBeTruthy();
  });
});

describe('message content', () => {
  it('starts a reply with the signature above the quote, from the first identity', async () => {
    const props = setup({
      seed: { replyTo: email, own: ['jan@example.com'] },
      identities: () => Promise.resolve([withSignature, boss]),
    });
    expect(((await ready()) as HTMLInputElement).value).toBe('Anna <anna@example.com>');
    expect((screen.getByLabelText(t.subject) as HTMLInputElement).value).toBe('Re: Plan');
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalled();
    });
    const html = sentDraft(props.composer)['htmlBody'] as string;
    expect(html.indexOf('nm-signature')).toBeGreaterThan(-1);
    expect(html.indexOf('nm-signature')).toBeLessThan(html.indexOf('<blockquote'));
    expect(html).toContain('Cześć');
    expect(sentDraft(props.composer)).toMatchObject({ inReplyTo: ['<m1@x>'] });
  });

  it('starts a forward with the original attachments and a translated header', async () => {
    const props = setup({ seed: { forward: email } });
    await ready();
    expect(screen.getByText('plik.pdf')).toBeTruthy();
    expect((screen.getByLabelText(t.subject) as HTMLInputElement).value).toBe('Fwd: Plan');
    fireEvent.change(screen.getByLabelText(t.to), { target: { value: 'ola@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalled();
    });
    const draft = sentDraft(props.composer);
    expect(draft['htmlBody']).toContain(t.forwardedMessage);
    expect(draft['attachments']).toEqual([
      { blobId: 'a1', type: 'application/pdf', name: 'plik.pdf', size: 20480 },
    ]);
  });

  it('opens a saved draft with its sender, attachments and pictures, and sends them on', async () => {
    const draft = {
      ...email,
      keywords: { $draft: true },
      from: [{ name: 'Szef', email: 'szef@example.com' }],
      to: [{ name: null, email: 'anna@example.com' }],
      cc: [{ name: null, email: 'ola@example.com' }],
      replyTo: [{ name: null, email: 'biuro@example.com' }],
      subject: 'Szkic',
      'header:Importance:asText': 'high',
      'header:Disposition-Notification-To:asText': 'szef@example.com',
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
      bodyValues: { h: { value: '<p>Treść <img src="cid:c1@x"></p>' } },
      attachments: [
        ...email.attachments,
        {
          partId: '3',
          blobId: 'bi',
          size: 3,
          name: 'a.png',
          type: 'image/png',
          charset: null,
          disposition: 'inline',
          cid: '<c1@x>',
        },
      ],
    } as unknown as Email;
    const props = setup({ seed: { edit: draft } });
    expect(((await ready()) as HTMLInputElement).value).toBe('anna@example.com');
    expect((screen.getByLabelText(t.from) as HTMLSelectElement).value).toBe('i2');
    expect((screen.getByLabelText(t.subject) as HTMLInputElement).value).toBe('Szkic');
    expect(screen.getByText('plik.pdf')).toBeTruthy();
    expect(screen.queryByText('a.png')).toBeNull();
    expect((screen.getByLabelText(t.replyTo) as HTMLInputElement).value).toBe('biuro@example.com');
    expect((screen.getByLabelText(t.importance) as HTMLSelectElement).value).toBe('high');
    expect((screen.getByLabelText(t.requestReceipt) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalled();
    });
    const sent = sentDraft(props.composer);
    expect(sent['htmlBody']).toContain('cid:c1@x');
    expect(sent['htmlBody']).not.toContain('nm-signature');
    expect(sent['inlineImages']).toEqual([
      { blobId: 'bi', type: 'image/png', name: 'a.png', size: 3, cid: 'c1@x' },
    ]);
    expect(sent['attachments']).toEqual([
      { blobId: 'a1', type: 'application/pdf', name: 'plik.pdf', size: 20480 },
    ]);
    expect(sent).toMatchObject({
      importance: 'high',
      readReceipt: true,
      replyTo: [{ email: 'biuro@example.com' }],
    });
  });

  it('starts a phishing report with the reported message attached', async () => {
    setup({
      seed: { report: { message: email, to: 'abuse@example.com', subject: t.phishingReportSubject } },
    });
    expect(((await ready()) as HTMLInputElement).value).toBe('abuse@example.com');
    expect(screen.getByText('report.eml')).toBeTruthy();
  });

  it('fills the form from a reply proposed by the assistant', async () => {
    setup({
      seed: { replyTo: email, own: [], draft: { to: ['ola@example.com'], subject: 'x', text: 'Dziękuję.' } },
    });
    expect(((await ready()) as HTMLInputElement).value).toBe('ola@example.com');
  });

  it('replaces the signature when another sender is chosen, but not in an opened draft', async () => {
    setup();
    await ready();
    fireEvent.change(screen.getByLabelText(t.from), { target: { value: 'i2' } });
    expect(setSignature).toHaveBeenCalledWith(expect.anything(), '<p>Szef firmy</p>');
    cleanup();
    vi.mocked(setSignature).mockClear();
    setup({ seed: { edit: { ...email, from: [{ name: null, email: 'jan@example.com' }] } as Email } });
    await ready();
    fireEvent.change(screen.getByLabelText(t.from), { target: { value: 'i2' } });
    expect(setSignature).not.toHaveBeenCalled();
  });

  it('inserts a template with its variables filled in', async () => {
    const template: MailTemplate = { id: 'm1', name: 'Powitanie', text: 'Dzień dobry {{name}}', html: null };
    const props = setup({ templates: () => Promise.resolve([template]) });
    fireEvent.change(await ready(), { target: { value: 'anna@example.com' } });
    fireEvent.click(await screen.findByRole('button', { name: t.templates }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Powitanie' }));
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalled();
    });
    expect(sentDraft(props.composer)['htmlBody']).toContain('Dzień dobry Jan');
    expect(sentDraft(props.composer)['textBody']).toContain('Dzień dobry Jan');
  });

  it('switches to plain text and back, sending only text in plain mode', async () => {
    const props = setup({ seed: { forward: email } });
    fireEvent.change(await ready(), { target: { value: 'ola@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.plainText }));
    const body = screen.getByLabelText(t.messageBody) as HTMLTextAreaElement;
    fireEvent.change(body, { target: { value: 'Sam tekst' } });
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalled();
    });
    const draft = sentDraft(props.composer);
    expect(draft['textBody']).toBe('Sam tekst');
    expect(draft).not.toHaveProperty('htmlBody');
    fireEvent.click(screen.getByRole('button', { name: t.richText }));
    expect(screen.getByRole('button', { name: t.plainText })).toBeTruthy();
  });

  it('sends the importance, reply-to and read receipt chosen in the options', async () => {
    const props = setup();
    fireEvent.change(await ready(), { target: { value: 'anna@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.messageOptions }));
    fireEvent.change(screen.getByLabelText(t.replyTo), { target: { value: 'biuro@example.com' } });
    fireEvent.change(screen.getByLabelText(t.importance), { target: { value: 'low' } });
    fireEvent.click(screen.getByLabelText(t.requestReceipt));
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalled();
    });
    expect(sentDraft(props.composer)).toMatchObject({
      importance: 'low',
      readReceipt: true,
      replyTo: [{ email: 'biuro@example.com' }],
    });
  });

  it('uploads pictures pasted into the editor and refers to them by cid', async () => {
    const props = setup();
    fireEvent.change(await ready(), { target: { value: 'anna@example.com' } });
    fireEvent.change(screen.getByLabelText(t.messageBody), {
      target: { value: '<img src="data:image/png;base64,iVBORw0KGgo=">' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalled();
    });
    expect(props.uploadBlob).toHaveBeenCalledTimes(1);
    const sent = sentDraft(props.composer);
    expect(sent['inlineImages']).toEqual([expect.objectContaining({ blobId: 'bu' })]);
    expect(sent['htmlBody']).toMatch(/cid:[\w-]+@nexus-mail/);
    expect(sent['htmlBody']).not.toContain('data:image');
  });
});

describe('attachments', () => {
  it('starts uploads for chosen files and lists the finished ones until removed', async () => {
    const props = setup();
    await ready();
    const picker = screen.getByLabelText(t.attach);
    const file = new File(['a'], 'a.txt');
    fireEvent.change(picker, { target: { files: [file] } });
    // Without encryption on the account there is no local store for files waiting to be encrypted.
    expect(props.uploads.add).toHaveBeenCalledWith(file, expect.any(Function), undefined);
    const done = props.uploads.add.mock.calls[0]![1] as (uploaded: unknown) => void;
    done({ blobId: 'b-a', type: 'text/plain', name: 'a.txt', size: 1 });
    expect(await screen.findByText('a.txt')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: `${t.removeAttachment} a.txt` }));
    expect(screen.queryByText('a.txt')).toBeNull();
  });

  it('shows progress, a failed transfer with retry, and a file that is too large', async () => {
    const jobs: UploadJob[] = [
      {
        id: 'u1',
        file: new File(['x'], 'idzie.bin'),
        state: 'uploading',
        loaded: 5,
        total: 10,
        problem: null,
      },
      {
        id: 'u2',
        file: new File(['x'], 'zly.bin'),
        state: 'failed',
        loaded: 0,
        total: 10,
        problem: 'failed',
      },
      {
        id: 'u3',
        file: new File(['x'], 'duzy.bin'),
        state: 'failed',
        loaded: 0,
        total: 10,
        problem: 'too-large',
      },
    ];
    const uploads = uploadsDouble(jobs);
    setup({ uploads: uploads as never });
    await ready();
    expect(screen.getByRole('progressbar', { name: `${t.uploading} idzie.bin` })).toBeTruthy();
    expect(screen.getByText(t.attachTooLarge, { exact: false })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.retry }));
    expect(uploads.retry).toHaveBeenCalledWith('u2');
    fireEvent.click(screen.getByRole('button', { name: `${t.cancel} zly.bin` }));
    expect(uploads.remove).toHaveBeenCalledWith('u2');
  });
});

describe('address suggestions', () => {
  it('offers contacts while a recipient is typed', async () => {
    const suggest = vi.fn(() => Promise.resolve(['Anna Nowak <anna@example.com>']));
    setup({ suggest });
    const to = await ready();
    fireEvent.change(to, { target: { value: 'x@example.com, a' } });
    expect(suggest).not.toHaveBeenCalled();
    fireEvent.change(to, { target: { value: 'x@example.com, an' } });
    expect(suggest).toHaveBeenCalledWith('an');
    await waitFor(() => {
      expect(document.querySelector('#nm-contacts option')?.getAttribute('value')).toBe(
        'Anna Nowak <anna@example.com>',
      );
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
