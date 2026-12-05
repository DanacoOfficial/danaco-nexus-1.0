// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/crypto-section.test.tsx
// Responsibility:   Implements crypto-section.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { createClientTranslator, CryptoError, type KeysState, type OwnKey, type PeerKey } from '@nexus-mail/client-core';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SettingsContext } from './context';

const PASSPHRASE = 'dobre-haslo-1';
const PUBLIC_KEY_OF_OLA = '-----BEGIN PGP PUBLIC KEY BLOCK-----\nola\n-----END PGP PUBLIC KEY BLOCK-----';

/** The encryption service as the screen sees it: its state, its subscription and the calls the screen makes. */
class FakeService {
  state: KeysState = { own: [], peers: [], unlocked: [], autocrypt: false };
  private readonly listeners = new Set<() => void>();
  publishable = true;
  private counter = 0;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  snapshot = () => this.state;
  set(patch: Partial<KeysState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
  private add(protocol: OwnKey['protocol'], email: string, backedUp: boolean): OwnKey {
    const key = ownKey({
      id: `k${String((this.counter += 1))}`,
      protocol,
      emails: [email],
      backedUp,
      active: !this.state.own.some((entry) => entry.emails.includes(email)),
    });
    this.set({ own: [...this.state.own, key], unlocked: [...this.state.unlocked, key.id] });
    return key;
  }
  generate = vi.fn((input: { name: string; email: string; passphrase: string }) => Promise.resolve(this.add('openpgp', input.email, false)));
  importPgp = vi.fn((armored: string, passphrase: string, backedUp?: boolean) => {
    if (passphrase !== PASSPHRASE) return Promise.reject(new CryptoError('wrong-passphrase'));
    return Promise.resolve(this.add('openpgp', armored.includes('ola') ? 'ola@example.pl' : 'x@example.pl', backedUp ?? true));
  });
  importSmime = vi.fn((_file: Uint8Array, _filePassword: string, _passphrase: string) => Promise.resolve(this.add('smime', 'anna@example.pl', true)));
  backup = vi.fn((_id: string) => Promise.resolve('-----BEGIN PGP PRIVATE ' + 'KEY BLOCK-----\nsecret\n-----END PGP PRIVATE ' + 'KEY BLOCK-----'));
  confirmBackup = vi.fn((id: string) => {
    this.set({ own: this.state.own.map((key) => (key.id === id ? { ...key, backedUp: true } : key)) });
  });
  makeActive = vi.fn((id: string) => {
    this.set({ own: this.state.own.map((key) => ({ ...key, active: key.id === id })) });
  });
  publish = vi.fn((id: string) => {
    if (!this.publishable) return Promise.reject(new CryptoError('unsupported', ['directory']));
    this.set({ own: this.state.own.map((key) => (key.id === id ? { ...key, published: true } : key)) });
    return Promise.resolve();
  });
  withdraw = vi.fn((id: string) => {
    this.set({ own: this.state.own.map((key) => (key.id === id ? { ...key, published: false } : key)) });
    return Promise.resolve();
  });
  setupMessage = vi.fn((_id: string) => Promise.resolve({ message: '-----BEGIN PGP MESSAGE-----\nsetup', passphrase: '1234-5678-1234-5678-1234-5678-1234-5678-1234' }));
  removeOwn = vi.fn((id: string) => {
    this.set({ own: this.state.own.filter((key) => key.id !== id) });
  });
  setAutocrypt = vi.fn((on: boolean) => {
    this.set({ autocrypt: on });
  });
  lock = vi.fn(() => {
    this.set({ unlocked: [] });
  });
  importPeer = vi.fn((text: string, email?: string) => {
    if (!text.includes('PUBLIC KEY')) return Promise.reject(new CryptoError('invalid-key'));
    const peer = peerKey('imported', email ?? 'ola@example.pl');
    this.set({ peers: [...this.state.peers, peer] });
    return Promise.resolve([peer]);
  });
  setVerified = vi.fn((peer: PeerKey, verified: boolean) => {
    this.set({ peers: this.state.peers.map((entry) => (entry.fingerprint === peer.fingerprint ? { ...entry, verified } : entry)) });
  });
  removePeer = vi.fn((peer: PeerKey) => {
    this.set({ peers: this.state.peers.filter((entry) => entry.fingerprint !== peer.fingerprint) });
  });
}

const holder = vi.hoisted(() => ({ services: new Map<string, unknown>(), requested: [] as string[] }));
vi.mock('../../client/crypto', () => ({
  cryptoServiceFor: (accountId: string) => {
    holder.requested.push(accountId);
    return holder.services.get(accountId);
  },
}));

const { CryptoSection } = await import('./crypto-section');

const T = createClientTranslator('pl', 'UTC').t;
const EN = createClientTranslator('en', 'UTC').t;

function ownKey(over: Partial<OwnKey> = {}): OwnKey {
  return {
    id: 'k0',
    protocol: 'openpgp',
    fingerprint: `fingerprint-${over.id ?? 'k0'}`,
    emails: ['anna@example.pl'],
    name: 'Anna',
    created: '2026-01-01T00:00:00Z',
    expires: '2028-01-01T00:00:00Z',
    algorithm: 'ed25519',
    publicKey: 'public',
    sealedSecret: 'sealed',
    backedUp: true,
    published: false,
    active: true,
    ...over,
  };
}

function peerKey(source: PeerKey['source'], email: string): PeerKey {
  return {
    protocol: 'openpgp',
    fingerprint: `fp-${source}-${email}`,
    emails: [email],
    name: '',
    created: '2026-01-01T00:00:00Z',
    expires: null,
    algorithm: 'ed25519',
    email,
    publicKey: 'key',
    source,
    verified: false,
    seenAt: '2026-01-01T00:00:00Z',
  };
}

let service: FakeService;

const context = (over: Partial<SettingsContext> = {}): SettingsContext =>
  ({ locale: 'pl-PL', email: 'anna@example.pl', mail: { accountId: 'acc' }, ...over }) as unknown as SettingsContext;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const labelled = (text: string) => screen.getByLabelText(new RegExp(`^${escape(text)}`));
const modeSelect = () => screen.getByLabelText(T('crypto.generate'), { selector: 'select' });
const formOf = (name: string) => screen.getByRole('button', { name }).closest('form')!;

beforeEach(() => {
  service = new FakeService();
  holder.services.clear();
  holder.requested.length = 0;
  holder.services.set('acc', service);
});

afterEach(() => {
  cleanup();
});

describe('own keys', () => {
  it('explains the section, offers an empty list and makes a key that must be backed up', async () => {
    render(<CryptoSection {...context()} />);
    expect(screen.getByText(T('crypto.intro'))).toBeTruthy();
    expect(screen.getByText(T('crypto.empty'))).toBeTruthy();
    const submit = screen.getByRole('button', { name: T('crypto.generate') }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.change(labelled(T('crypto.generateName')), { target: { value: 'Anna' } });
    fireEvent.change(labelled(T('crypto.generatePassphrase')), { target: { value: 'krótkie' } });
    expect(submit.disabled).toBe(true);
    fireEvent.change(labelled(T('crypto.generatePassphrase')), { target: { value: PASSPHRASE } });
    expect(submit.disabled).toBe(false);
    fireEvent.submit(submit.closest('form')!);
    expect(await screen.findByText('anna@example.pl')).toBeTruthy();
    expect(service.generate).toHaveBeenCalledWith({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    expect(screen.getByRole('alert').textContent).toBe(T('crypto.backupMissing'));
    expect((labelled(T('crypto.generatePassphrase')) as HTMLInputElement).value).toBe('');
    expect(screen.getByRole('status').textContent).toBe(T('crypto.unlocked', { count: 1 }));
  });

  it('does not submit a form that is not ready', () => {
    render(<CryptoSection {...context()} />);
    fireEvent.submit(formOf(T('crypto.generate')));
    expect(service.generate).not.toHaveBeenCalled();
  });

  it('shows a backup for the person to write down and counts the key backed up when they say so', async () => {
    service.set({ own: [ownKey({ backedUp: false })] });
    render(<CryptoSection {...context()} />);
    expect(screen.getByText(T('crypto.backupMissing'))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: T('crypto.backup') }));
    const box = (await screen.findByLabelText(T('crypto.backup'))) as HTMLTextAreaElement;
    expect(box.value).toContain('BEGIN PGP PRIVATE ' + 'KEY BLOCK');
    expect(screen.getByText(T('crypto.backupWarning'))).toBeTruthy();
    const select = vi.fn();
    box.select = select;
    fireEvent.focus(box);
    expect(select).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: T('crypto.backupDone') }));
    await waitFor(() => {
      expect(screen.queryByText(T('crypto.backupMissing'))).toBeNull();
    });
    expect(screen.queryByLabelText(T('crypto.backup'))).toBeNull();
    expect(service.confirmBackup).toHaveBeenCalledWith('k0');
  });

  it('publishes a key in the directory and withdraws it again', async () => {
    service.set({ own: [ownKey()] });
    render(<CryptoSection {...context()} />);
    fireEvent.click(screen.getByRole('button', { name: T('crypto.publish') }));
    fireEvent.click(await screen.findByRole('button', { name: T('crypto.withdraw') }));
    expect(await screen.findByRole('button', { name: T('crypto.publish') })).toBeTruthy();
    expect(service.publish).toHaveBeenCalledWith('k0');
    expect(service.withdraw).toHaveBeenCalledWith('k0');
  });

  it('says why an action failed and clears the message at the next one', async () => {
    service.publishable = false;
    service.set({ own: [ownKey()] });
    render(<CryptoSection {...context()} />);
    fireEvent.click(screen.getByRole('button', { name: T('crypto.publish') }));
    expect((await screen.findByRole('alert')).textContent).toBe(T('errors.cryptoUnsupported'));
    fireEvent.click(screen.getByRole('button', { name: T('crypto.backup') }));
    await screen.findByLabelText(T('crypto.backup'));
    expect(screen.queryByText(T('errors.cryptoUnsupported'))).toBeNull();
  });

  it('shows an Autocrypt Setup Message with its passphrase until it is closed', async () => {
    service.set({ own: [ownKey()] });
    render(<CryptoSection {...context()} />);
    fireEvent.click(screen.getByRole('button', { name: T('crypto.setupMessage') }));
    const passphrase = (await screen.findByDisplayValue(/^(\d{4}-){8}\d{4}$/)) as HTMLInputElement;
    expect(passphrase.readOnly).toBe(true);
    expect(screen.getAllByDisplayValue(/BEGIN PGP MESSAGE/)).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: T('actions.close') }));
    expect(screen.queryByDisplayValue(/BEGIN PGP MESSAGE/)).toBeNull();
  });

  it('asks before deleting a key, and deletes it when confirmed', async () => {
    service.set({ own: [ownKey()] });
    render(<CryptoSection {...context()} />);
    fireEvent.click(screen.getByRole('button', { name: T('crypto.delete') }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: T('actions.cancel') }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(service.removeOwn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: T('crypto.delete') }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: T('crypto.delete') }));
    await waitFor(() => {
      expect(screen.getByText(T('crypto.empty'))).toBeTruthy();
    });
    expect(service.removeOwn).toHaveBeenCalledWith('k0');
  });

  it('marks the active key and lets another one take over', async () => {
    service.set({ own: [ownKey({ id: 'k1' }), ownKey({ id: 'k2', active: false })] });
    render(<CryptoSection {...context()} />);
    expect(screen.getAllByText(new RegExp(T('crypto.active')))).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: T('crypto.makeActive') }));
    await waitFor(() => {
      expect(service.makeActive).toHaveBeenCalledWith('k2');
    });
    expect(screen.queryByRole('button', { name: T('crypto.makeActive') })).toBeTruthy();
  });

  it('shows an S/MIME identity without the actions that only an OpenPGP key has', () => {
    service.set({ own: [ownKey({ protocol: 'smime', emails: [], name: 'Anna S', expires: '2030-05-06T00:00:00Z' })] });
    render(<CryptoSection {...context()} />);
    const heading = screen.getByText('Anna S').parentElement!;
    expect(heading.textContent).toContain(T('crypto.protocolSmime'));
    expect(heading.textContent).toContain('2030-05-06');
    for (const label of ['crypto.backup', 'crypto.publish', 'crypto.setupMessage', 'crypto.makeActive'] as const) {
      expect(screen.queryByRole('button', { name: T(label) })).toBeNull();
    }
    expect(screen.queryByText(T('crypto.publishNote'))).toBeNull();
  });

  it('says a key never expires and shows a published key as published', () => {
    service.set({ own: [ownKey({ expires: null, published: true, backedUp: false, active: false })] });
    render(<CryptoSection {...context()} />);
    expect(screen.getByText(new RegExp(T('crypto.neverExpires')))).toBeTruthy();
    expect(screen.getByText(new RegExp(T('crypto.published')))).toBeTruthy();
    expect(screen.getByRole('button', { name: T('crypto.makeActive') })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe(T('crypto.backupMissing'));
    expect(screen.getByRole('button', { name: T('crypto.withdraw') })).toBeTruthy();
  });
});

describe('importing own keys', () => {
  it('imports a secret OpenPGP key with its passphrase', async () => {
    render(<CryptoSection {...context()} />);
    fireEvent.change(modeSelect(), { target: { value: 'pgp' } });
    fireEvent.change(labelled(T('crypto.importPgpText')), { target: { value: '-----BEGIN PGP PRIVATE ' + 'KEY BLOCK----- ola' } });
    fireEvent.change(labelled(T('crypto.importPgpPassphrase')), { target: { value: 'zle-haslo-9' } });
    fireEvent.submit(formOf(T('crypto.importPgp')));
    expect((await screen.findByRole('alert')).textContent).toBe(T('errors.cryptoPassphrase'));
    fireEvent.change(labelled(T('crypto.importPgpPassphrase')), { target: { value: PASSPHRASE } });
    fireEvent.submit(formOf(T('crypto.importPgp')));
    expect(await screen.findByText('ola@example.pl')).toBeTruthy();
    expect(service.importPgp).toHaveBeenLastCalledWith('-----BEGIN PGP PRIVATE ' + 'KEY BLOCK----- ola', PASSPHRASE, false);
    expect(screen.getAllByRole('alert').map((node) => node.textContent)).toContain(T('crypto.backupMissing'));
  });

  it('hands a PKCS#12 file with both passwords to the service, and shows a refusal', async () => {
    service.importSmime.mockRejectedValueOnce(new Error('x'));
    render(<CryptoSection {...context()} />);
    fireEvent.change(modeSelect(), { target: { value: 'smime' } });
    const file = new File([new Uint8Array([1, 2, 3])], 'anna.p12');
    Object.defineProperty(file, 'arrayBuffer', { value: () => Promise.resolve(new Uint8Array([1, 2, 3]).buffer) });
    fireEvent.change(screen.getByLabelText(T('crypto.importFile'), { selector: 'input' }), { target: { files: [file] } });
    fireEvent.change(labelled(T('crypto.importFilePassword')), { target: { value: 'plik' } });
    fireEvent.change(labelled(T('crypto.importSmimePassphrase')), { target: { value: PASSPHRASE } });
    fireEvent.submit(formOf(T('crypto.importSmime')));
    expect((await screen.findByRole('alert')).textContent).toBe(T('errors.generic'));
    fireEvent.submit(formOf(T('crypto.importSmime')));
    await waitFor(() => {
      expect(service.importSmime).toHaveBeenCalledTimes(2);
    });
    const [bytes, filePassword, passphrase] = service.importSmime.mock.calls[1]!;
    expect([Array.from(bytes), filePassword, passphrase]).toEqual([[1, 2, 3], 'plik', PASSPHRASE]);
    await waitFor(() => {
      expect((labelled(T('crypto.importSmimePassphrase')) as HTMLInputElement).value).toBe('');
    });
  });

  it('needs a file before an S/MIME identity can be imported, and takes the choice back', () => {
    render(<CryptoSection {...context()} />);
    fireEvent.change(modeSelect(), { target: { value: 'smime' } });
    fireEvent.change(labelled(T('crypto.importSmimePassphrase')), { target: { value: PASSPHRASE } });
    const submit = screen.getByRole('button', { name: T('crypto.importSmime') }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    const picker = screen.getByLabelText(T('crypto.importFile'), { selector: 'input' });
    fireEvent.change(picker, { target: { files: [new File(['x'], 'a.p12')] } });
    expect(submit.disabled).toBe(false);
    fireEvent.change(picker, { target: { files: [] } });
    expect(submit.disabled).toBe(true);
  });

  it('does not import an S/MIME identity when the file was taken back before submitting', () => {
    render(<CryptoSection {...context()} />);
    fireEvent.change(modeSelect(), { target: { value: 'smime' } });
    fireEvent.change(labelled(T('crypto.importSmimePassphrase')), { target: { value: PASSPHRASE } });
    fireEvent.submit(formOf(T('crypto.importSmime')));
    expect(service.importSmime).not.toHaveBeenCalled();
  });
});

describe('keys of other people', () => {
  it('lists none at first and imports a pasted public key under its address', async () => {
    render(<CryptoSection {...context()} />);
    expect(screen.getByText(T('crypto.peersEmpty'))).toBeTruthy();
    const submit = screen.getByRole('button', { name: T('crypto.importPeer') }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.change(labelled(T('crypto.importPeerText')), { target: { value: PUBLIC_KEY_OF_OLA } });
    expect(submit.disabled).toBe(false);
    fireEvent.submit(submit.closest('form')!);
    expect(await screen.findByText('ola@example.pl')).toBeTruthy();
    expect(service.importPeer).toHaveBeenCalledWith(PUBLIC_KEY_OF_OLA, undefined);
    expect((labelled(T('crypto.importPeerText')) as HTMLTextAreaElement).value).toBe('');
  });

  it('files a key under the address the person types', async () => {
    render(<CryptoSection {...context()} />);
    fireEvent.change(labelled(T('crypto.importPeerText')), { target: { value: PUBLIC_KEY_OF_OLA } });
    fireEvent.change(screen.getAllByLabelText(T('crypto.generateEmail'))[1]!, { target: { value: ' inny@example.pl ' } });
    fireEvent.submit(formOf(T('crypto.importPeer')));
    await waitFor(() => {
      expect(service.importPeer).toHaveBeenCalledWith(PUBLIC_KEY_OF_OLA, 'inny@example.pl');
    });
  });

  it('refuses text that is not a key and says so', async () => {
    render(<CryptoSection {...context()} />);
    fireEvent.change(labelled(T('crypto.importPeerText')), { target: { value: 'to nie jest klucz' } });
    fireEvent.submit(formOf(T('crypto.importPeer')));
    expect((await screen.findByRole('alert')).textContent).toBe(T('errors.cryptoInvalidKey'));
  });

  it('shows where each key came from, marks it verified and removes it', async () => {
    service.set({
      peers: [peerKey('autocrypt', 'a@x.pl'), peerKey('directory', 'b@x.pl'), peerKey('message', 'c@x.pl'), peerKey('imported', 'd@x.pl')],
    });
    render(<CryptoSection {...context()} />);
    for (const source of ['sourceAutocrypt', 'sourceDirectory', 'sourceMessage', 'sourceImported'] as const) {
      expect(screen.getByText(new RegExp(T(`crypto.${source}`)))).toBeTruthy();
    }
    fireEvent.click(screen.getAllByRole('checkbox', { name: T('crypto.markVerified') })[0]!);
    await waitFor(() => {
      expect(service.state.peers.filter((peer) => peer.verified)).toHaveLength(1);
    });
    const row = screen.getByText('b@x.pl').closest('li')!;
    fireEvent.click(within(row).getByRole('button', { name: T('crypto.delete') }));
    await waitFor(() => {
      expect(screen.queryByText('b@x.pl')).toBeNull();
    });
  });
});

describe('locking and the language', () => {
  it('turns Autocrypt on and off, and locks the keys again', async () => {
    service.set({ own: [ownKey()], unlocked: ['k0'] });
    render(<CryptoSection {...context()} />);
    const autocrypt = screen.getByRole('checkbox', { name: T('crypto.autocrypt') }) as HTMLInputElement;
    expect(autocrypt.checked).toBe(false);
    fireEvent.click(autocrypt);
    await waitFor(() => {
      expect(service.setAutocrypt).toHaveBeenCalledWith(true);
    });
    const lock = screen.getByRole('button', { name: T('crypto.lock') }) as HTMLButtonElement;
    expect(lock.disabled).toBe(false);
    expect(screen.getByRole('status').textContent).toBe(T('crypto.unlocked', { count: 1 }));
    fireEvent.click(lock);
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(T('crypto.locked'));
    });
    expect((screen.getByRole('button', { name: T('crypto.lock') }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows English texts for an English locale and keeps the keys of the person while another mailbox is shown', () => {
    holder.services.set('own', service);
    render(<CryptoSection {...context({ locale: 'en-GB', keyAccountId: 'own' })} />);
    expect(screen.getByText(EN('crypto.intro'))).toBeTruthy();
    expect(holder.requested.every((id) => id === 'own')).toBe(true);
  });

  it('uses the mailbox it is shown for when no other holds the keys', () => {
    render(<CryptoSection {...context()} />);
    expect(holder.requested.every((id) => id === 'acc')).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
