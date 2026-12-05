// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/compose-panel-crypto.test.tsx
// Responsibility:   Implements compose-panel-crypto.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { CryptoError } from '@nexus-mail/client-core';
import { type Identity, JmapNetworkError } from '@nexus-mail/jmap-client';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { ComposePanel, type ComposePanelProps } from './compose-panel';
import { identity } from './test-support/fixtures';

type Props = Record<string, unknown>;

const hoisted = vi.hoisted(() => ({ captured: {} as Record<string, Props>, html: { current: '' } }));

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
      hoisted.html.current = state.current.html;
      const edit = (change: (html: string) => string) => ({
        run: () => {
          state.current.html = change(state.current.html);
          hoisted.html.current = state.current.html;
          return true;
        },
      });
      editorRef.current = {
        getHTML: () => state.current.html,
        chain: () => ({
          focus: () => ({
            insertContent: (content: string) => edit((html) => html + content),
            setContent: (content: string) => edit(() => content),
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
vi.mock('./compose-protection', () => ({
  ComposeProtection: (props: Props) => {
    hoisted.captured['protection'] = props;
    return null;
  },
}));
vi.mock('./compose-assistant', () => ({
  ComposeAssistant: (props: Props) => {
    hoisted.captured['assistant'] = props;
    return null;
  },
}));

const t = messages('pl');
const fn = (props: Props, name: string) => props[name] as (...args: unknown[]) => unknown;

const NO_JOBS: never[] = [];

const boss: Identity = { ...identity, id: 'i2', name: 'Szef', email: 'szef@example.com' };

const sealed = { message: new Uint8Array([1, 2, 3]), from: 'jan@example.com', recipients: ['anna@example.com'] };

function setup(over: Record<string, unknown> = {}, composerOver: { canUndo?: boolean; savedDraft?: string; discard?: () => Promise<void> } = {}) {
  const composer = {
    saveDraft: vi.fn((..._args: unknown[]) => Promise.resolve('d1')),
    saveRawDraft: vi.fn((..._args: unknown[]) => Promise.resolve('d2')),
    send: vi.fn((..._args: unknown[]) => Promise.resolve({ submissionId: 's1', releaseAt: new Date() })),
    sendRaw: vi.fn((..._args: unknown[]) => Promise.resolve({ submissionId: 's2', releaseAt: new Date() })),
    undo: vi.fn(() => Promise.resolve(true)),
    discard: composerOver.discard ?? vi.fn(() => Promise.resolve()),
    canUndo: composerOver.canUndo ?? false,
    savedDraft: composerOver.savedDraft ?? null,
  };
  const crypto = {
    service: {},
    local: {
      clear: vi.fn(),
      add: vi.fn(() => 'local:1'),
      remember: vi.fn(),
      release: vi.fn((_fields: unknown, _upload: unknown) => Promise.resolve(null as unknown)),
    },
    protect: vi.fn((_fields: unknown, _mode: string) => Promise.resolve(null as unknown)),
    autocrypt: vi.fn((_identityId: string) => Promise.resolve(null as string | null)),
  };
  const uploads = {
    subscribe: () => () => undefined,
    snapshot: () => NO_JOBS,
    add: vi.fn((..._args: unknown[]) => 'upload-1'),
    retry: vi.fn(),
    remove: vi.fn(),
  };
  const uploadBlob = vi.fn((..._args: unknown[]) => Promise.resolve({ blobId: 'bu', type: 'text/plain', name: 'a.txt', size: 1 }));
  const queue = vi.fn((..._args: unknown[]) => Promise.resolve());
  const onClose = vi.fn();
  const onSent = vi.fn();
  const onQueued = vi.fn();
  const onUndone = vi.fn();
  const props = {
    t,
    locale: 'pl-PL',
    seed: {},
    composer,
    identities: () => Promise.resolve([identity, boss]),
    templates: null,
    uploads,
    uploadBlob,
    blobUrl: (blobId: string, name: string) => `/jmap/download/acc/${blobId}/${name}`,
    online: true,
    queue,
    onClose,
    onSent,
    onQueued,
    onUndone,
    crypto,
    ...over,
  };
  render(<ComposePanel {...(props as unknown as ComposePanelProps)} />);
  return { composer, crypto, uploads, uploadBlob, queue, onClose, onSent, onQueued, onUndone };
}

async function ready() {
  const to = await screen.findByLabelText(t.to);
  fireEvent.change(to, { target: { value: 'anna@example.com' } });
  return to;
}

const choose = async (protection: Record<string, unknown>) => {
  await act(async () => {
    fn(hoisted.captured['protection']!, 'onChange')(protection);
    await Promise.resolve();
  });
};

beforeEach(() => {
  hoisted.captured = {};
  hoisted.html.current = '';
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('identities', () => {
  it('says the identities cannot be read', async () => {
    setup({ identities: () => Promise.reject(new Error('down')) });
    expect((await screen.findByRole('alert')).textContent).toBe(t.identitiesUnavailable);
  });

  it('says there is no identity to write from', async () => {
    setup({ identities: () => Promise.resolve([]) });
    expect((await screen.findByRole('alert')).textContent).toBe(t.noIdentity);
  });
});

describe('what is added before the message is stored or sent', () => {
  it('uploads the files that stayed on the computer and adds the key header of an ordinary message', async () => {
    const props = setup();
    const released = { attachments: [{ blobId: 'bu', type: 'text/plain', name: 'a.txt', size: 1 }], inlineImages: [] };
    props.crypto.local.release.mockResolvedValue(released);
    props.crypto.autocrypt.mockResolvedValue('addr=jan@example.com; keydata=AAAA');
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalled();
    });
    const upload = props.crypto.local.release.mock.calls[0]![1] as (bytes: Uint8Array, name: string, type: string) => Promise<unknown>;
    await upload(new Uint8Array([1]), 'a.txt', 'text/plain');
    expect(props.uploadBlob).toHaveBeenCalledWith(expect.any(Blob), 'a.txt');
    const draft = props.composer.send.mock.calls[0]![0] as Record<string, unknown>;
    expect(draft['autocrypt']).toBe('addr=jan@example.com; keydata=AAAA');
    expect(props.crypto.autocrypt).toHaveBeenCalled();
  });

  it('goes on without the key header when it cannot be made', async () => {
    const props = setup();
    props.crypto.autocrypt.mockRejectedValue(new Error('no key'));
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalled();
    });
    expect((props.composer.send.mock.calls[0]![0] as Record<string, unknown>)['autocrypt']).toBeUndefined();
  });

  it('adds no key header to a signed message, and keeps the files on the computer while it is encrypted', async () => {
    const props = setup();
    await ready();
    await screen.findByRole('button', { name: t.send });
    await choose({ encrypt: false, sign: true, protocol: 'openpgp' });
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalled();
    });
    expect(props.crypto.autocrypt).not.toHaveBeenCalled();
    expect(props.crypto.local.release).toHaveBeenCalled();
    props.crypto.local.release.mockClear();
    await choose({ encrypt: true, sign: false, protocol: 'openpgp' });
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.crypto.protect).toHaveBeenCalledTimes(2);
    });
    expect(props.crypto.local.release).not.toHaveBeenCalled();
  });

  it('hands the new files to the queue of uploads, kept on the computer when the message is encrypted', async () => {
    const props = setup();
    await ready();
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(['x'], 'a.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(props.uploads.add.mock.calls[0]![2]).toMatchObject({ only: false });
    await choose({ encrypt: true, sign: false, protocol: 'openpgp' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(props.uploads.add.mock.calls[1]![2]).toMatchObject({ only: true });
    const done = props.uploads.add.mock.calls[1]![1] as (uploaded: unknown) => void;
    act(() => {
      done({ blobId: 'local:1', type: 'text/plain', name: 'a.txt', size: 1 });
    });
    expect(await screen.findByText('a.txt')).toBeTruthy();
  });

  it('forgets the files kept on the computer when the window closes', async () => {
    const props = setup();
    await ready();
    cleanup();
    expect(props.crypto.local.clear).toHaveBeenCalled();
  });
});

describe('sending a protected message', () => {
  it('sends the protected bytes with the envelope', async () => {
    const props = setup({}, { canUndo: true });
    props.crypto.protect.mockResolvedValue(sealed);
    await ready();
    fireEvent.change(screen.getByLabelText(t.sendLater), { target: { value: '2026-12-01T09:00' } });
    fireEvent.click(screen.getByRole('button', { name: t.schedule }));
    await waitFor(() => {
      expect(props.composer.sendRaw).toHaveBeenCalled();
    });
    const [bytes, options] = props.composer.sendRaw.mock.calls[0]! as unknown as [Uint8Array, Record<string, unknown>];
    expect(bytes).toBe(sealed.message);
    expect(options).toMatchObject({ from: 'jan@example.com', recipients: ['anna@example.com'], sendAt: expect.any(Date) });
    expect(props.composer.send).not.toHaveBeenCalled();
    expect(props.onSent).toHaveBeenCalled();
  });

  it('says why the message could not be protected and sends nothing', async () => {
    const props = setup();
    props.crypto.protect.mockRejectedValue(new CryptoError('no-key', []));
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    expect((await screen.findByRole('alert')).textContent).not.toBe('');
    expect(props.composer.send).not.toHaveBeenCalled();
    expect(props.composer.sendRaw).not.toHaveBeenCalled();
  });

  it('keeps a protected message in the outbox as its bytes only when there is no connection', async () => {
    const props = setup({ online: false });
    props.crypto.protect.mockResolvedValue(sealed);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.onQueued).toHaveBeenCalledWith('send');
    });
    const queued = props.queue.mock.calls[0]![0] as Record<string, unknown>;
    expect(queued['sealed']).toEqual({ message: 'AQID', from: 'jan@example.com', recipients: ['anna@example.com'] });
    expect(queued['fields']).toMatchObject({ text: '' });
    expect(queued['fields']).not.toHaveProperty('html');
  });

  it('keeps the draft the server already stored with the queued message', async () => {
    const props = setup({ online: false }, { savedDraft: 'draft-7' });
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.onQueued).toHaveBeenCalled();
    });
    expect(props.queue.mock.calls[0]![0]).toMatchObject({ draftId: 'draft-7' });
  });
});

describe('autosave of protected drafts', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  it('stores the protected form of a draft', async () => {
    const props = setup();
    props.crypto.protect.mockResolvedValue(sealed);
    await ready();
    await vi.advanceTimersByTimeAsync(2600);
    expect(props.composer.saveRawDraft).toHaveBeenCalledWith(sealed.message);
    expect(props.composer.saveDraft).not.toHaveBeenCalled();
    await screen.findByText(t.draftSaved);
  });

  it('keeps a draft in the outbox when the connection fails, as protected bytes when it was protected', async () => {
    const props = setup({}, { savedDraft: 'draft-3' });
    props.composer.saveRawDraft.mockRejectedValue(new JmapNetworkError(new Error('offline')));
    props.crypto.protect.mockResolvedValue(sealed);
    await ready();
    await vi.advanceTimersByTimeAsync(2600);
    expect(props.queue).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'draft', draftId: 'draft-3', sealed: expect.objectContaining({ message: 'AQID' }) }),
    );
    await screen.findByText(t.draftSavedLocally);
  });

  it('keeps an ordinary draft in the outbox with its text', async () => {
    const props = setup();
    props.composer.saveDraft.mockRejectedValue(new JmapNetworkError(new Error('offline')));
    await ready();
    await vi.advanceTimersByTimeAsync(2600);
    expect(props.queue.mock.calls[0]![0]).not.toHaveProperty('sealed');
  });

  it('stores nothing of a draft that is to be encrypted but could not be', async () => {
    const props = setup();
    props.composer.saveDraft.mockRejectedValue(new JmapNetworkError(new Error('offline')));
    props.crypto.protect.mockRejectedValue(new CryptoError('no-key', []));
    await ready();
    await choose({ encrypt: true, sign: false, protocol: 'openpgp' });
    await vi.advanceTimersByTimeAsync(2600);
    expect(props.queue).not.toHaveBeenCalled();
  });

  it('ignores a failure that is not a lost connection', async () => {
    const props = setup();
    props.composer.saveDraft.mockRejectedValue(new Error('refused'));
    await ready();
    await vi.advanceTimersByTimeAsync(2600);
    expect(props.queue).not.toHaveBeenCalled();
  });
});

describe('templates and the assistant', () => {
  const template = { id: 't1', name: 'Powitanie', text: 'Dzień dobry', html: null };

  async function openTemplate(props: ReturnType<typeof setup>) {
    fireEvent.click(await screen.findByRole('button', { name: t.templates }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Powitanie' }));
    return props;
  }

  it('inserts a template into the editor', async () => {
    const props = setup({ templates: () => Promise.resolve([template]) as never });
    await ready();
    await openTemplate(props);
    expect(hoisted.html.current).toContain('Dzień dobry');
  });

  it('inserts a template into the plain text', async () => {
    const props = setup({ templates: () => Promise.resolve([template]) as never });
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.plainText }));
    fireEvent.change(await screen.findByLabelText(t.messageBody), { target: { value: 'Cześć. ' } });
    await openTemplate(props);
    expect((screen.getByLabelText(t.messageBody) as HTMLTextAreaElement).value).toBe('Cześć. Dzień dobry');
  });

  it('shows no templates when they cannot be read', async () => {
    setup({ templates: () => Promise.reject(new Error('down')) });
    await ready();
    expect((await screen.findByRole('button', { name: t.templates })).hasAttribute('disabled')).toBe(false);
  });

  it('puts the answer of the assistant into the editor, replacing or adding', async () => {
    setup({ assistant: true });
    await ready();
    await screen.findByLabelText(t.messageBody);
    const apply = fn(hoisted.captured['assistant']!, 'apply');
    act(() => {
      apply('Nowa treść', 'replace');
    });
    expect(hoisted.html.current).toContain('Nowa treść');
    act(() => {
      apply('Dodatek', 'insert');
    });
    expect(hoisted.html.current).toContain('Dodatek');
    expect(fn(hoisted.captured['assistant']!, 'currentText')()).toContain('Nowa treść');
  });

  it('puts the answer of the assistant into the plain text, replacing or adding', async () => {
    setup({ assistant: true });
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.plainText }));
    const body = await screen.findByLabelText(t.messageBody);
    act(() => {
      fn(hoisted.captured['assistant']!, 'apply')('Pierwsza', 'insert');
    });
    expect((body as HTMLTextAreaElement).value).toBe('Pierwsza');
    act(() => {
      fn(hoisted.captured['assistant']!, 'apply')('Druga', 'insert');
    });
    expect((body as HTMLTextAreaElement).value).toBe('Pierwsza\n\nDruga');
    act(() => {
      fn(hoisted.captured['assistant']!, 'apply')('Cała', 'replace');
    });
    expect((body as HTMLTextAreaElement).value).toBe('Cała');
    expect(fn(hoisted.captured['assistant']!, 'currentText')()).toBe('Cała');
  });

  it('does not offer the assistant for a message that is to be encrypted', async () => {
    setup({ assistant: true });
    await ready();
    expect(hoisted.captured['assistant']).toBeDefined();
    hoisted.captured = { protection: hoisted.captured['protection']! };
    await choose({ encrypt: true, sign: false, protocol: 'openpgp' });
    expect(hoisted.captured['assistant']).toBeUndefined();
  });

  it('goes back from the plain text to the editor with the text typed', async () => {
    setup();
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.plainText }));
    fireEvent.change(await screen.findByLabelText(t.messageBody), { target: { value: 'Tekst' } });
    fireEvent.click(screen.getByRole('button', { name: t.richText }));
    await waitFor(() => {
      expect(hoisted.html.current).toContain('Tekst');
    });
  });
});

describe('closing', () => {
  it('stores the draft before closing and closes with Escape', async () => {
    const props = setup();
    await ready();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => {
      expect(props.onClose).toHaveBeenCalled();
    });
    expect(props.composer.saveDraft).toHaveBeenCalled();
  });

  it('closes without storing when nothing was typed', async () => {
    const props = setup();
    await screen.findByLabelText(t.to);
    fireEvent.click(screen.getByRole('button', { name: t.closeSaveDraft }));
    await waitFor(() => {
      expect(props.onClose).toHaveBeenCalled();
    });
    expect(props.composer.saveDraft).not.toHaveBeenCalled();
  });

  it('discards the draft, and says when that failed for another reason than the connection', async () => {
    const props = setup({}, { discard: vi.fn(() => Promise.reject(new Error('refused'))) });
    await screen.findByLabelText(t.to);
    fireEvent.click(screen.getByRole('button', { name: t.discard }));
    await waitFor(() => {
      expect(props.onClose).toHaveBeenCalled();
    });
    expect(screen.queryByRole('alert')).not.toBeNull();
  });

  it('discards the draft when the connection is lost without a message', async () => {
    const props = setup({}, { discard: vi.fn(() => Promise.reject(new JmapNetworkError(new Error('offline')))) });
    await screen.findByLabelText(t.to);
    fireEvent.click(screen.getByRole('button', { name: t.discard }));
    await waitFor(() => {
      expect(props.onClose).toHaveBeenCalled();
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('suggests addresses once two letters are typed', async () => {
    const suggest = vi.fn(() => Promise.resolve(['anna@example.com']));
    setup({ suggest });
    const to = await screen.findByLabelText(t.to);
    fireEvent.change(to, { target: { value: 'a' } });
    expect(suggest).not.toHaveBeenCalled();
    fireEvent.change(to, { target: { value: 'jan@example.com, an' } });
    await waitFor(() => {
      expect(suggest).toHaveBeenCalledWith('an');
    });
    await waitFor(() => {
      expect(document.querySelector('datalist option')).not.toBeNull();
    });
  });
});

describe('pictures in the message', () => {
  const picture = '<img src="data:image/png;base64,iVBORw0KGgo=">';

  async function typePicture() {
    await ready();
    fireEvent.change(await screen.findByLabelText(t.messageBody), { target: { value: picture } });
  }

  it('uploads a picture of the message and remembers its bytes for later encryption', async () => {
    const props = setup();
    await typePicture();
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalled();
    });
    expect(props.uploadBlob).toHaveBeenCalledTimes(1);
    expect(props.crypto.local.remember).toHaveBeenCalledWith('bu', expect.any(Uint8Array));
  });

  it('keeps a picture on the computer while the message is to be encrypted', async () => {
    const props = setup();
    await typePicture();
    await choose({ encrypt: true, sign: false, protocol: 'openpgp' });
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.crypto.protect).toHaveBeenCalled();
    });
    expect(props.uploadBlob).not.toHaveBeenCalled();
    expect(props.crypto.local.add).toHaveBeenCalledWith(expect.any(Uint8Array));
    const fields = props.crypto.protect.mock.calls[0]![0] as { inlineImages: { blobId: string }[] };
    expect(fields.inlineImages[0]!.blobId).toBe('local:1');
  });

  it('does not upload a picture again when the message is sent a second time', async () => {
    const props = setup();
    props.composer.send.mockRejectedValueOnce(new Error('refused'));
    await typePicture();
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.sendFailed);
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalledTimes(2);
    });
    expect(props.uploadBlob).toHaveBeenCalledTimes(1);
  });
});

describe('details of the window', () => {
  const waiting = (identities: ComposePanelProps['identities']) =>
    ({
      t,
      locale: 'pl-PL',
      seed: {},
      composer: {},
      identities,
      templates: null,
      uploads: { subscribe: () => () => undefined, snapshot: () => NO_JOBS },
      blobUrl: () => '',
      online: true,
    }) as unknown as ComposePanelProps;

  it('speaks English for an English locale', async () => {
    setup({ locale: 'en-US' });
    expect(await screen.findByLabelText(t.to)).toBeTruthy();
  });

  it('forgets the identities when the window closes before they arrive, whether they arrive or fail', async () => {
    let arrive: (list: Identity[]) => void = () => undefined;
    let fail: (error: Error) => void = () => undefined;
    render(
      <ComposePanel
        {...waiting(
          () =>
            new Promise<Identity[]>((resolve) => {
              arrive = resolve;
            }),
        )}
      />,
    ).unmount();
    arrive([identity]);
    render(
      <ComposePanel
        {...waiting(
          () =>
            new Promise<Identity[]>((_resolve, reject) => {
              fail = reject;
            }),
        )}
      />,
    ).unmount();
    fail(new Error('late'));
    await Promise.resolve();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('sends with Control or Command and Enter', async () => {
    const props = setup();
    await ready();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Enter', metaKey: true });
    await waitFor(() => {
      expect(props.composer.send).toHaveBeenCalledTimes(1);
    });
  });

  it('does not tell about an undo that no longer works', async () => {
    const props = setup({}, { canUndo: true });
    props.composer.undo.mockResolvedValue(false);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.onSent).toHaveBeenCalled();
    });
    (props.onSent.mock.calls[0]![0] as () => void)();
    await waitFor(() => {
      expect(props.composer.undo).toHaveBeenCalled();
    });
    expect(props.onUndone).not.toHaveBeenCalled();
  });

  it('sends the protected bytes at once when no time is chosen', async () => {
    const props = setup();
    props.crypto.protect.mockResolvedValue(sealed);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    await waitFor(() => {
      expect(props.composer.sendRaw).toHaveBeenCalled();
    });
    expect(props.composer.sendRaw.mock.calls[0]![1]).not.toHaveProperty('sendAt');
  });

  it('adds no files when the chooser gives none', async () => {
    const props = setup();
    await ready();
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    fireEvent.change(input, { target: { files: null } });
    expect(props.uploads.add).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
