// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/crypto-panel/crypto-panel.test.tsx
// Responsibility:   Implements crypto-panel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { CryptoError, type KeysState, type OwnKey, type PeerKey } from '@nexus-mail/client-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { button, check, cleanup, click, control, enter, has, hasButton, render, settle, submit, t } from '../../test-support/dom.js';

const PASSPHRASE = 'dobre-haslo-1';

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
    const key = ownKey({ id: `k${String((this.counter += 1))}`, protocol, emails: [email], backedUp, active: !this.state.own.some((entry) => entry.emails.includes(email)) });
    this.set({ own: [...this.state.own, key], unlocked: [...this.state.unlocked, key.id] });
    return key;
  }
  generate = vi.fn((input: { name: string; email: string; passphrase: string }) => Promise.resolve(this.add('openpgp', input.email, false)));
  importPgp = vi.fn((armored: string, passphrase: string, backedUp?: boolean) => {
    if (passphrase !== PASSPHRASE) return Promise.reject(new CryptoError('wrong-passphrase'));
    return Promise.resolve(this.add('openpgp', armored.includes('ola') ? 'ola@example.pl' : 'x@example.pl', backedUp ?? true));
  });
  importSmime = vi.fn((_file: Uint8Array, _filePassword: string, _passphrase: string) => Promise.resolve(this.add('smime', 'anna@example.pl', true)));
  backup = vi.fn((_id: string) => Promise.resolve('-----BEGIN PGP PRIVATE ' + 'KEY BLOCK-----\nsecret'));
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

const holder = vi.hoisted(() => ({ service: null as unknown }));
vi.mock('../../crypto.js', () => ({ cryptoService: () => holder.service }));

const { CryptoPanel } = await import('./crypto-panel.js');

let service: FakeService;
const identities = [{ email: 'anna@example.pl' }] as never;
const show = () => render(<CryptoPanel />, { ownAccount: { id: 'own' } as never, identities });

beforeEach(() => {
  service = new FakeService();
  holder.service = service;
});

afterEach(async () => {
  await cleanup();
});

describe('own keys', () => {
  it('explains the section, shows an empty list and makes a key that must be backed up', async () => {
    await show();
    expect(has(t('crypto.intro'))).toBe(true);
    expect(has(t('crypto.empty'))).toBe(true);
    const submitButton = button(t('crypto.generate'));
    expect(submitButton.disabled).toBe(true);
    await enter(control(t('crypto.generateName')), 'Anna');
    await enter(control(t('crypto.generatePassphrase')), 'krótkie');
    expect(submitButton.disabled).toBe(true);
    await enter(control(t('crypto.generatePassphrase')), PASSPHRASE);
    expect(submitButton.disabled).toBe(false);
    await submit(submitButton.closest('form')!);
    await settle();
    expect(service.generate).toHaveBeenCalledWith({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    expect(has('anna@example.pl')).toBe(true);
    expect(has(t('crypto.backupMissing'))).toBe(true);
    expect((control(t('crypto.generatePassphrase')) as HTMLInputElement).value).toBe('');
    expect(has(t('crypto.unlocked', { count: 1 }))).toBe(true);
  });

  it('does not submit a form that is not ready', async () => {
    await show();
    await submit(button(t('crypto.generate')).closest('form')!);
    expect(service.generate).not.toHaveBeenCalled();
  });

  it('uses no address when the person has no identity yet', async () => {
    await render(<CryptoPanel />, { ownAccount: { id: 'own' } as never, identities: [] });
    expect((control(t('crypto.generateEmail')) as HTMLInputElement).value).toBe('');
  });

  it('shows a backup to write down and counts the key backed up when the person says so', async () => {
    service.set({ own: [ownKey({ backedUp: false })] });
    await show();
    await click(button(t('crypto.backup')));
    await settle();
    const box = control(t('crypto.backup')) as HTMLTextAreaElement;
    expect(box.value).toContain('BEGIN PGP PRIVATE ' + 'KEY BLOCK');
    const select = vi.fn();
    box.select = select;
    box.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(select).toHaveBeenCalled();
    await click(button(t('crypto.backupDone')));
    await settle();
    expect(service.confirmBackup).toHaveBeenCalledWith('k0');
    expect(has(t('crypto.backupMissing'))).toBe(false);
    expect(hasButton(t('crypto.backupDone'))).toBe(false);
  });

  it('publishes and withdraws a key, and says why an action failed', async () => {
    service.set({ own: [ownKey()] });
    await show();
    await click(button(t('crypto.publish')));
    await settle();
    await click(button(t('crypto.withdraw')));
    await settle();
    expect(service.publish).toHaveBeenCalledWith('k0');
    expect(service.withdraw).toHaveBeenCalledWith('k0');
    service.publishable = false;
    await click(button(t('crypto.publish')));
    await settle();
    expect(document.querySelector('p[role="alert"]')?.textContent).toBe(t('errors.cryptoUnsupported'));
    await click(button(t('crypto.backup')));
    await settle();
    expect(has(t('errors.cryptoUnsupported'))).toBe(false);
  });

  it('shows an Autocrypt Setup Message with its passphrase until it is closed', async () => {
    service.set({ own: [ownKey()] });
    await show();
    await click(button(t('crypto.setupMessage')));
    await settle();
    expect((control(t('crypto.setupPassphrase')) as HTMLInputElement).value).toMatch(/^(\d{4}-){8}\d{4}$/);
    expect((control(t('crypto.setupMessage')) as HTMLTextAreaElement).value).toContain('BEGIN PGP MESSAGE');
    await click(button(t('actions.close')));
    expect(document.body.textContent).not.toContain(t('crypto.setupPassphrase'));
  });

  it('deletes a key after the person confirms', async () => {
    service.set({ own: [ownKey()] });
    await show();
    await click(button(t('crypto.delete')));
    const dialog = document.querySelector('[role="dialog"]')!;
    await click(button(t('actions.cancel'), dialog));
    expect(service.removeOwn).not.toHaveBeenCalled();
    await click(button(t('crypto.delete')));
    await click(button(t('crypto.delete'), document.querySelector('[role="dialog"]')!));
    await settle();
    expect(service.removeOwn).toHaveBeenCalledWith('k0');
  });

  it('marks the active key and lets another take over', async () => {
    service.set({ own: [ownKey({ id: 'k1' }), ownKey({ id: 'k2', active: false })] });
    await show();
    expect(document.body.textContent.match(new RegExp(t('crypto.active'), 'g'))).toHaveLength(1);
    await click(button(t('crypto.makeActive')));
    expect(service.makeActive).toHaveBeenCalledWith('k2');
  });

  it('shows an S/MIME identity without the actions that only an OpenPGP key has, and a key that never expires', async () => {
    service.set({ own: [ownKey({ protocol: 'smime', emails: [], name: 'Anna S', expires: null, backedUp: false, published: true, active: false })] });
    await show();
    expect(has(/Anna S/)).toBe(true);
    expect(document.body.textContent).toContain(t('crypto.protocolSmime'));
    expect(document.body.textContent).toContain(t('crypto.neverExpires'));
    expect(document.body.textContent).toContain(t('crypto.published'));
    for (const label of ['crypto.backup', 'crypto.publish', 'crypto.withdraw', 'crypto.setupMessage'] as const) {
      expect(hasButton(t(label))).toBe(false);
    }
    expect(has(t('crypto.publishNote'))).toBe(false);
    expect(hasButton(t('crypto.makeActive'))).toBe(true);
  });
});

describe('importing own keys', () => {
  it('imports a secret OpenPGP key with its passphrase', async () => {
    await show();
    await enter(control(t('crypto.generate')), 'pgp');
    await enter(control(t('crypto.importPgpText')), '-----BEGIN PGP PRIVATE ' + 'KEY BLOCK----- ola');
    await enter(control(t('crypto.importPgpPassphrase')), 'zle-haslo-9');
    await submit(button(t('crypto.importPgp')).closest('form')!);
    await settle();
    expect(document.querySelector('p[role="alert"]')?.textContent).toBe(t('errors.cryptoPassphrase'));
    await enter(control(t('crypto.importPgpPassphrase')), PASSPHRASE);
    await submit(button(t('crypto.importPgp')).closest('form')!);
    await settle();
    expect(service.importPgp).toHaveBeenLastCalledWith('-----BEGIN PGP PRIVATE ' + 'KEY BLOCK----- ola', PASSPHRASE, false);
    expect(has('ola@example.pl')).toBe(true);
  });

  it('hands a PKCS#12 file with both passwords to the service, and shows a refusal', async () => {
    service.importSmime.mockRejectedValueOnce(new Error('x'));
    await show();
    await enter(control(t('crypto.generate')), 'smime');
    const file = new File([new Uint8Array([1, 2, 3])], 'anna.p12');
    Object.defineProperty(file, 'arrayBuffer', { value: () => Promise.resolve(new Uint8Array([1, 2, 3]).buffer) });
    const picker = control(t('crypto.importFile'));
    Object.defineProperty(picker, 'files', { value: [file], configurable: true });
    picker.dispatchEvent(new Event('change', { bubbles: true }));
    await enter(control(t('crypto.importFilePassword')), 'plik');
    await enter(control(t('crypto.importSmimePassphrase')), PASSPHRASE);
    await submit(button(t('crypto.importSmime')).closest('form')!);
    await settle();
    expect(document.querySelector('p[role="alert"]')?.textContent).toBe(t('errors.generic'));
    await submit(button(t('crypto.importSmime')).closest('form')!);
    await settle();
    const [bytes, filePassword, passphrase] = service.importSmime.mock.calls[1]!;
    expect([Array.from(bytes), filePassword, passphrase]).toEqual([[1, 2, 3], 'plik', PASSPHRASE]);
  });

  it('needs a file before an S/MIME identity can be imported, and nothing happens without one', async () => {
    await show();
    await enter(control(t('crypto.generate')), 'smime');
    await enter(control(t('crypto.importSmimePassphrase')), PASSPHRASE);
    const importButton = button(t('crypto.importSmime'));
    expect(importButton.disabled).toBe(true);
    await submit(importButton.closest('form')!);
    expect(service.importSmime).not.toHaveBeenCalled();
    const picker = control(t('crypto.importFile'));
    Object.defineProperty(picker, 'files', { value: [new File(['x'], 'a.p12')], configurable: true });
    picker.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    expect(importButton.disabled).toBe(false);
    Object.defineProperty(picker, 'files', { value: [], configurable: true });
    picker.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    expect(importButton.disabled).toBe(true);
  });
});

describe('keys of other people', () => {
  const PUBLIC_KEY = '-----BEGIN PGP PUBLIC KEY BLOCK-----\nola';

  it('lists none at first and imports a pasted public key under its address or the one typed', async () => {
    await show();
    expect(has(t('crypto.peersEmpty'))).toBe(true);
    const importButton = button(t('crypto.importPeer'));
    expect(importButton.disabled).toBe(true);
    await enter(control(t('crypto.importPeerText')), PUBLIC_KEY);
    await submit(importButton.closest('form')!);
    await settle();
    expect(service.importPeer).toHaveBeenLastCalledWith(PUBLIC_KEY, undefined);
    expect(has('ola@example.pl')).toBe(true);
    expect((control(t('crypto.importPeerText')) as HTMLTextAreaElement).value).toBe('');
    await enter(control(t('crypto.importPeerText')), PUBLIC_KEY);
    await enter(document.querySelectorAll<HTMLInputElement>('input[type="email"]')[1]!, ' inny@example.pl ');
    await submit(importButton.closest('form')!);
    await settle();
    expect(service.importPeer).toHaveBeenLastCalledWith(PUBLIC_KEY, 'inny@example.pl');
  });

  it('refuses text that is not a key and says so', async () => {
    await show();
    await enter(control(t('crypto.importPeerText')), 'to nie jest klucz');
    await submit(button(t('crypto.importPeer')).closest('form')!);
    await settle();
    expect(document.querySelector('p[role="alert"]')?.textContent).toBe(t('errors.cryptoInvalidKey'));
  });

  it('shows where each key came from, marks it verified and removes it after confirmation', async () => {
    service.set({ peers: [peerKey('autocrypt', 'a@x.pl'), peerKey('directory', 'b@x.pl'), peerKey('message', 'c@x.pl'), peerKey('imported', 'd@x.pl')] });
    await show();
    for (const source of ['sourceAutocrypt', 'sourceDirectory', 'sourceMessage', 'sourceImported'] as const) {
      expect(document.body.textContent).toContain(t(`crypto.${source}`));
    }
    await check(document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[1]!, true);
    expect(service.setVerified).toHaveBeenCalledTimes(1);
    const row = document.body.querySelectorAll('li')[1]!;
    await click(button(t('crypto.delete'), row));
    const dialog = document.querySelector('[role="dialog"]')!;
    const confirm = [...dialog.querySelectorAll('button')].find((entry) => entry.textContent === t('crypto.delete'))!;
    await click(confirm);
    await settle();
    expect(service.removePeer).toHaveBeenCalledTimes(1);
  });
});

describe('locking', () => {
  it('turns Autocrypt on and off, and locks the keys again', async () => {
    service.set({ own: [ownKey()], unlocked: ['k0'] });
    await show();
    await check(control(t('crypto.autocrypt')) as HTMLInputElement, true);
    expect(service.setAutocrypt).toHaveBeenCalledWith(true);
    const lock = button(t('crypto.lock'));
    expect(lock.disabled).toBe(false);
    await click(lock);
    expect(service.lock).toHaveBeenCalledTimes(1);
    expect(has(t('crypto.locked'))).toBe(true);
    expect(button(t('crypto.lock')).disabled).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
