// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/protection-components.test.tsx
// Responsibility:   Implements protection-components.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import {
  createClientTranslator,
  type CryptoService,
  type OpenedContent,
  type OwnKey,
  type Protection,
  type ProtectedIndex,
  type RecipientKey,
} from '@nexus-mail/client-core';
import type { Email } from '@nexus-mail/jmap-client';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ComposeProtection } from './compose-protection';
import { PassphraseDialog } from './passphrase-dialog';
import { OpenedDownload, OpenedFrame, openedDocument, ProtectedBanner } from './protected-message';

const mocks = vi.hoisted(() => ({
  openMessageContent: vi.fn<(request: unknown) => Promise<unknown>>(),
  setPassphraseHandler: vi.fn<(handler: unknown) => void>(),
}));

vi.mock('@nexus-mail/client-core', async (original) => ({
  ...(await original<typeof import('@nexus-mail/client-core')>()),
  openMessageContent: mocks.openMessageContent,
}));
vi.mock('../client/crypto', () => ({ setPassphraseHandler: mocks.setPassphraseHandler }));

const translator = createClientTranslator('pl', 'UTC');
const t = translator.t;

const signature = (over: Partial<OpenedContent['signature']> = {}): OpenedContent['signature'] => ({
  state: 'valid',
  protocol: 'openpgp',
  signer: 'ABCD',
  signerEmail: 'jan@example.pl',
  differsFromSender: false,
  chainUnchecked: false,
  ...over,
});

const opened = (over: Partial<OpenedContent> = {}, report: Partial<OpenedContent['signature']> = {}): OpenedContent => ({
  text: 'Treść <b>jawna</b>',
  html: null,
  attachments: [],
  protocol: 'openpgp',
  encrypted: true,
  signature: signature(report),
  ...over,
});

const text = (value: string) => ({
  textBody: [{ partId: '1', type: 'text/plain' }],
  htmlBody: [],
  attachments: [],
  bodyValues: { '1': { value } },
});

const encryptedMail = { id: 'e1', ...text('-----BEGIN PGP MESSAGE-----\nabc\n-----END PGP MESSAGE-----') } as unknown as Email;
const signedPgpMail = { id: 'e2', ...text('-----BEGIN PGP SIGNED MESSAGE-----\nabc') } as unknown as Email;
const smimeEncrypted = {
  id: 'e3',
  textBody: [],
  htmlBody: [],
  attachments: [{ partId: '2', type: 'application/pkcs7-mime' }],
  bodyValues: {},
} as unknown as Email;
const smimeSigned = {
  id: 'e4',
  textBody: [],
  htmlBody: [],
  attachments: [{ partId: '2', type: 'application/pkcs7-mime' }],
  bodyValues: {},
  'header:Content-Type:asText': 'application/pkcs7-mime; smime-type=signed-data',
} as unknown as Email;
const plainMail = { id: 'e5', ...text('Zwykła wiadomość') } as unknown as Email;

const services = { service: {} as CryptoService, mail: {} as never, index: {} as ProtectedIndex, translator };

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

beforeEach(() => {
  mocks.openMessageContent.mockReset();
  mocks.setPassphraseHandler.mockReset();
});

describe('banner of a protected message', () => {
  const show = (email: Email, content: OpenedContent | null = null, onOpened = vi.fn()) => {
    render(<ProtectedBanner email={email} services={services} opened={content} onOpened={onOpened} />);
    return onOpened;
  };

  it('shows nothing for an ordinary message', () => {
    show(plainMail);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('names the protocol and offers to decrypt or to check the signature', () => {
    show(encryptedMail);
    expect(screen.getByText(t('crypto.encryptedBanner', { protocol: t('crypto.protocolOpenpgp') }))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('crypto.decrypt') })).toBeTruthy();
    cleanup();
    show(smimeEncrypted);
    expect(screen.getByText(t('crypto.encryptedBanner', { protocol: t('crypto.protocolSmime') }))).toBeTruthy();
    cleanup();
    show(signedPgpMail);
    expect(screen.getByText(t('crypto.signedBanner', { protocol: t('crypto.protocolOpenpgp') }))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('crypto.verifySignature') })).toBeTruthy();
    cleanup();
    show(smimeSigned);
    expect(screen.getByText(t('crypto.signedBanner', { protocol: t('crypto.protocolSmime') }))).toBeTruthy();
  });

  it('opens the content on request and hands it over', async () => {
    const content = opened();
    mocks.openMessageContent.mockResolvedValue(content);
    const onOpened = show(encryptedMail);
    fireEvent.click(screen.getByRole('button', { name: t('crypto.decrypt') }));
    await waitFor(() => {
      expect(onOpened).toHaveBeenCalledWith(content);
    });
    expect((mocks.openMessageContent.mock.calls[0]![0] as { view: { encryption: string } }).view.encryption).toBe('pgp-inline');
  });

  it('disables the button while it works, and hands nothing over when there was nothing to open', async () => {
    let finish: (value: unknown) => void = () => undefined;
    mocks.openMessageContent.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const onOpened = show(encryptedMail);
    fireEvent.click(screen.getByRole('button', { name: t('crypto.decrypt') }));
    expect((screen.getByRole('button', { name: t('crypto.decrypt') }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => {
      finish(null);
      await Promise.resolve();
    });
    expect(onOpened).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: t('crypto.decrypt') }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('explains why the content could not be opened', async () => {
    mocks.openMessageContent.mockRejectedValue(new Error('network'));
    show(encryptedMail);
    fireEvent.click(screen.getByRole('button', { name: t('crypto.decrypt') }));
    expect((await screen.findByRole('alert')).textContent).not.toBe('');
  });

  it('says the content was decrypted and the signature is valid, with the signer', () => {
    show(encryptedMail, opened());
    expect(screen.getByText(t('crypto.decrypted'))).toBeTruthy();
    expect(screen.getByText(t('crypto.signatureValid', { signer: ': jan@example.pl' }))).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows a signature without a known signer, and one that is not valid', () => {
    show(encryptedMail, opened({}, { signerEmail: null, state: 'unknown-key' }));
    expect(screen.getByText(t('crypto.signatureUnknown', { signer: '' }))).toBeTruthy();
    cleanup();
    show(encryptedMail, opened({}, { state: 'invalid' }));
    expect(screen.getByText(t('crypto.signatureInvalid', { signer: ': jan@example.pl' }))).toBeTruthy();
  });

  it('says nothing about a signature the message does not have, nor about decrypting what was only signed', () => {
    show(signedPgpMail, opened({ encrypted: false }, { state: 'none' }));
    expect(screen.queryByText(t('crypto.decrypted'))).toBeNull();
    expect(screen.getAllByText(/./)).toHaveLength(1);
  });

  it('warns about a signer who is not the sender and a chain that was not checked', () => {
    show(smimeEncrypted, opened({ protocol: 'smime' }, { differsFromSender: true, chainUnchecked: true }));
    expect(screen.getByText(t('crypto.signatureDiffers'))).toBeTruthy();
    expect(screen.getByText(t('crypto.chainUnchecked'))).toBeTruthy();
  });
});

describe('opened content', () => {
  it('shows plain text as text and escapes it', () => {
    const html = openedDocument(opened(), 'light');
    expect(html).toContain('white-space:pre-wrap');
    expect(html).toContain('Treść &#60;b&#62;jawna&#60;/b&#62;');
    expect(html).not.toContain('<b>');
  });

  it('shows HTML without remote content and with the pictures of the message from memory', () => {
    const content = opened({
      html: '<p>Cześć</p><img src="cid:logo"><img src="https://tracker.example.pl/x.gif">',
      attachments: [
        { name: 'logo.png', type: 'image/png', cid: 'logo', bytes: Uint8Array.from([0, 0, 0]) },
        { name: 'plan.pdf', type: 'application/pdf', cid: null, bytes: Uint8Array.from([1]) },
      ] as never,
    });
    const html = openedDocument(content, 'dark');
    expect(html).toContain('Cześć');
    expect(html).toContain('data:image/png;base64,AAAA');
    expect(html).not.toContain('tracker.example.pl');
  });

  it('gives the styles of the document the nonce of the page', () => {
    const script = document.createElement('script');
    Object.defineProperty(script, 'nonce', { value: 'abc123' });
    script.setAttribute('nonce', 'abc123');
    document.head.append(script);
    try {
      const html = openedDocument(opened({ html: '<style>p{color:red}</style><p>x</p>' }), 'light');
      expect(html).toContain('abc123');
    } finally {
      script.remove();
    }
  });

  it('shows the content in a sandboxed frame', () => {
    render(<OpenedFrame opened={opened()} title="Treść" className="ramka" />);
    const frame = screen.getByTitle('Treść');
    expect(frame.getAttribute('sandbox')).not.toBeNull();
    expect(frame.getAttribute('srcdoc')).toContain('jawna');
    expect(frame.className).toBe('ramka');
  });

  it('offers an attachment as a local download and releases the address when it goes away', () => {
    const create = vi.fn(() => 'blob:local/1');
    const revoke = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
    const view = render(<OpenedDownload attachment={{ name: 'plan.pdf', type: 'application/pdf', cid: null, bytes: Uint8Array.from([1, 2]) } as never} />);
    const link = screen.getByRole('link', { name: 'plan.pdf' });
    expect(link.getAttribute('href')).toBe('blob:local/1');
    expect(link.getAttribute('download')).toBe('plan.pdf');
    view.unmount();
    expect(revoke).toHaveBeenCalledWith('blob:local/1');
  });
});

describe('protection chosen for a message', () => {
  const recipientKeys = vi.fn<(addresses: string[], protocol: string) => Promise<RecipientKey[]>>();

  function service(own: { protocol: string }[] = []) {
    const state = { own };
    return { subscribe: () => () => undefined, snapshot: () => state, recipientKeys } as unknown as CryptoService;
  }

  function show(over: { protection?: Protection | undefined; recipients?: string; own?: { protocol: string }[]; onChange?: (value: Protection) => void } = {}) {
    const onChange = over.onChange ?? vi.fn();
    const view = render(
      <ComposeProtection
        translator={translator}
        service={service(over.own)}
        protection={over.protection}
        recipients={over.recipients ?? ''}
        onChange={onChange}
      />,
    );
    return { onChange, view };
  }

  beforeEach(() => {
    recipientKeys.mockReset();
    recipientKeys.mockResolvedValue([]);
    vi.useFakeTimers();
  });

  it('starts with nothing chosen and OpenPGP selected', () => {
    show();
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('openpgp');
    expect((screen.getByLabelText(t('crypto.encrypt')) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText(t('crypto.sign')) as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(t('crypto.draftNote'))).toBeNull();
  });

  it('reports each change with the other choices kept', () => {
    const { onChange } = show({ protection: { encrypt: true, sign: false, protocol: 'smime' }, own: [{ protocol: 'smime' }] });
    fireEvent.click(screen.getByLabelText(t('crypto.sign')));
    expect(onChange).toHaveBeenLastCalledWith({ encrypt: true, sign: true, protocol: 'smime' });
    fireEvent.click(screen.getByLabelText(t('crypto.encrypt')));
    expect(onChange).toHaveBeenLastCalledWith({ encrypt: false, sign: false, protocol: 'smime' });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'openpgp' } });
    expect(onChange).toHaveBeenLastCalledWith({ encrypt: true, sign: false, protocol: 'openpgp' });
  });

  it('warns that there is no key of the person for the chosen protocol, but only while something is to be protected', () => {
    show({ protection: { encrypt: false, sign: true, protocol: 'openpgp' }, own: [{ protocol: 'smime' }] });
    expect(screen.getByRole('alert').textContent).toBe(t('crypto.noOwnKey'));
    cleanup();
    show({ protection: { encrypt: true, sign: true, protocol: 'openpgp' }, own: [{ protocol: 'openpgp' }] });
    expect(screen.queryByRole('alert')).toBeNull();
    cleanup();
    show({ protection: { encrypt: false, sign: false, protocol: 'openpgp' } });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('looks the recipients up after a pause and names the ones without a key', async () => {
    recipientKeys.mockResolvedValue([
      { email: 'anna@example.pl', key: { id: 'k1' } },
      { email: 'jan@example.pl', key: null },
    ] as unknown as RecipientKey[]);
    show({ protection: { encrypt: true, sign: false, protocol: 'openpgp' }, recipients: 'anna@example.pl, nie-adres, jan@example.pl', own: [{ protocol: 'openpgp' }] });
    expect(recipientKeys).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(recipientKeys).toHaveBeenCalledWith(['anna@example.pl', 'jan@example.pl'], 'openpgp');
    expect(screen.getByText(t('crypto.recipientReady', { address: 'anna@example.pl' }))).toBeTruthy();
    expect(screen.getByText(t('crypto.recipientMissing', { address: 'jan@example.pl' }))).toBeTruthy();
    expect(screen.getByText(t('crypto.draftNote'))).toBeTruthy();
  });

  it('looks no one up when nothing is encrypted or there is no recipient', async () => {
    show({ recipients: 'anna@example.pl' });
    cleanup();
    show({ protection: { encrypt: true, sign: false, protocol: 'openpgp' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(recipientKeys).not.toHaveBeenCalled();
    expect(screen.getByText(t('crypto.draftNote'))).toBeTruthy();
  });

  it('shows no recipients when the lookup fails, and forgets the answer when encryption is turned off', async () => {
    recipientKeys.mockRejectedValueOnce(new Error('down'));
    const { view } = show({ protection: { encrypt: true, sign: false, protocol: 'openpgp' }, recipients: 'anna@example.pl', own: [{ protocol: 'openpgp' }] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(screen.queryByText(/anna@example.pl/)).toBeNull();
    recipientKeys.mockResolvedValue([{ email: 'anna@example.pl', key: { id: 'k1' } }] as unknown as RecipientKey[]);
    view.rerender(
      <ComposeProtection translator={translator} service={service([{ protocol: 'openpgp' }])} protection={{ encrypt: true, sign: false, protocol: 'smime' }} recipients="anna@example.pl" onChange={vi.fn()} />,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(screen.getByText(t('crypto.recipientReady', { address: 'anna@example.pl' }))).toBeTruthy();
    view.rerender(
      <ComposeProtection translator={translator} service={service([{ protocol: 'openpgp' }])} protection={{ encrypt: false, sign: false, protocol: 'smime' }} recipients="anna@example.pl" onChange={vi.fn()} />,
    );
    expect(screen.queryByText(t('crypto.recipientReady', { address: 'anna@example.pl' }))).toBeNull();
  });

  it('ignores an answer that arrives after the recipients changed or the form closed', async () => {
    let answer: (keys: RecipientKey[]) => void = () => undefined;
    let fail: (error: Error) => void = () => undefined;
    recipientKeys
      .mockReturnValueOnce(new Promise<RecipientKey[]>((resolve) => { answer = resolve; }))
      .mockReturnValueOnce(new Promise<RecipientKey[]>((_resolve, reject) => { fail = reject; }));
    const protection: Protection = { encrypt: true, sign: false, protocol: 'openpgp' };
    const { view } = show({ protection, recipients: 'anna@example.pl' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    view.rerender(<ComposeProtection translator={translator} service={service()} protection={protection} recipients="jan@example.pl" onChange={vi.fn()} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    answer([{ email: 'anna@example.pl', key: { id: 'k1' } }] as unknown as RecipientKey[]);
    view.unmount();
    fail(new Error('late'));
    await act(async () => {
      await Promise.resolve();
    });
    expect(recipientKeys).toHaveBeenCalledTimes(2);
  });
});

describe('passphrase dialog', () => {
  type Ask = (key: OwnKey) => Promise<string | null>;
  const key = (over: Partial<OwnKey> = {}) => ({ id: 'k1', name: 'Klucz służbowy', emails: ['anna@example.pl'], ...over }) as unknown as OwnKey;
  const handler = (): Ask => mocks.setPassphraseHandler.mock.calls[0]![0] as Ask;

  async function ask(which = key()) {
    let answer: Promise<string | null> = Promise.resolve(null);
    await act(async () => {
      answer = handler()(which);
      await Promise.resolve();
    });
    return { answer };
  }

  it('shows nothing until a key is asked for, and names it by its address or its name', async () => {
    render(<PassphraseDialog translator={translator} cancel="Anuluj" />);
    expect(screen.queryByRole('dialog')).toBeNull();
    await ask();
    expect(await screen.findByRole('dialog', { name: t('crypto.passphrasePrompt', { name: 'anna@example.pl' }) })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Anuluj' }));
    await ask(key({ emails: [] }));
    expect(await screen.findByRole('dialog', { name: t('crypto.passphrasePrompt', { name: 'Klucz służbowy' }) })).toBeTruthy();
  });

  it('answers with the typed passphrase and closes', async () => {
    render(<PassphraseDialog translator={translator} cancel="Anuluj" />);
    const { answer } = await ask();
    const field = document.querySelector<HTMLInputElement>('input[type="password"]')!;
    expect((screen.getByRole('button', { name: t('crypto.unlock') }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(field, { target: { value: 'tajne hasło' } });
    fireEvent.submit(field.closest('form')!);
    await expect(answer).resolves.toBe('tajne hasło');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('does not answer an empty passphrase', async () => {
    render(<PassphraseDialog translator={translator} cancel="Anuluj" />);
    const settled = vi.fn();
    const { answer } = await ask();
    void answer.then(settled);
    const field = document.querySelector<HTMLInputElement>('input[type="password"]')!;
    fireEvent.submit(field.closest('form')!);
    await act(async () => {
      await Promise.resolve();
    });
    expect(settled).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('answers that there is no passphrase when the person cancels or presses Escape', async () => {
    render(<PassphraseDialog translator={translator} cancel="Anuluj" />);
    const { answer: cancelled } = await ask();
    fireEvent.click(screen.getByRole('button', { name: 'Anuluj' }));
    await expect(cancelled).resolves.toBeNull();
    const { answer: escaped } = await ask();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Enter' });
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await expect(escaped).resolves.toBeNull();
  });

  it('forgets what was typed when the next key is asked for, and stops listening when it is removed', async () => {
    const view = render(<PassphraseDialog translator={translator} cancel="Anuluj" />);
    await ask();
    const field = document.querySelector<HTMLInputElement>('input[type="password"]')!;
    fireEvent.change(field, { target: { value: 'stare' } });
    await ask(key({ id: 'k2' }));
    expect(document.querySelector<HTMLInputElement>('input[type="password"]')!.value).toBe('');
    view.unmount();
    expect(mocks.setPassphraseHandler).toHaveBeenLastCalledWith(null);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
