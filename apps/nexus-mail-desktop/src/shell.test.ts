// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/shell.test.ts
// Responsibility:   Implements shell.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { KeychainError } from '@nexus-mail/client-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const tauri = vi.hoisted(() => ({ invoke: vi.fn(), listen: vi.fn(), openUrl: vi.fn() }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: tauri.invoke }));
vi.mock('@tauri-apps/api/event', () => ({ listen: tauri.listen }));
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: tauri.openUrl }));

const { tauriShell } = await import('./shell.js');

beforeEach(() => {
  vi.resetAllMocks();
});

describe('key directory', () => {
  it('turns the bytes of the shell into a key, or none', async () => {
    tauri.invoke.mockResolvedValueOnce([153, 1, 2]).mockResolvedValueOnce(null);
    expect(await tauriShell.directoryKey('https://example.org/.well-known/openpgpkey/hu/a')).toEqual(new Uint8Array([153, 1, 2]));
    expect(tauri.invoke).toHaveBeenCalledWith('directory_key', { address: 'https://example.org/.well-known/openpgpkey/hu/a' });
    expect(await tauriShell.directoryKey('https://example.org/x')).toBeNull();
  });
});

describe('key store of the system', () => {
  it('reads, writes and deletes a secret by name', async () => {
    tauri.invoke.mockResolvedValueOnce('tajne').mockResolvedValue(undefined);
    expect(await tauriShell.secretGet('tokens')).toBe('tajne');
    await tauriShell.secretSet('tokens', 'nowe');
    await tauriShell.secretDelete('tokens');
    expect(tauri.invoke.mock.calls).toEqual([
      ['secret_get', { name: 'tokens' }],
      ['secret_set', { name: 'tokens', value: 'nowe' }],
      ['secret_delete', { name: 'tokens' }],
    ]);
  });

  it('names a refusal of the key store, whether it comes as an error or as text', async () => {
    tauri.invoke.mockRejectedValueOnce(new Error('locked')).mockRejectedValueOnce('denied').mockRejectedValueOnce(new Error('busy'));
    await expect(tauriShell.secretGet('a')).rejects.toThrow(new KeychainError('locked'));
    await expect(tauriShell.secretSet('a', 'b')).rejects.toThrow('key store: denied');
    await expect(tauriShell.secretDelete('a')).rejects.toBeInstanceOf(KeychainError);
  });
});

describe('windows and the operating system', () => {
  it('opens an address in the system browser', async () => {
    tauri.openUrl.mockResolvedValue(undefined);
    await tauriShell.openExternal('https://example.org');
    expect(tauri.openUrl).toHaveBeenCalledWith('https://example.org');
  });

  it('hands over what the system gave the app at start and what arrives later', async () => {
    tauri.invoke.mockResolvedValue([{ kind: 'mailto', url: 'mailto:a@x.pl' }]);
    expect(await tauriShell.uiReady()).toEqual([{ kind: 'mailto', url: 'mailto:a@x.pl' }]);
    expect(tauri.invoke).toHaveBeenCalledWith('ui_ready');
    const stop = vi.fn();
    tauri.listen.mockResolvedValue(stop);
    const handler = vi.fn();
    expect(await tauriShell.onIncoming(handler)).toBe(stop);
    const [name, listener] = tauri.listen.mock.calls[0] as unknown as [string, (event: { payload: unknown }) => void];
    expect(name).toBe('incoming');
    listener({ payload: { kind: 'file', path: '/a.eml', extension: 'eml' } });
    expect(handler).toHaveBeenCalledWith({ kind: 'file', path: '/a.eml', extension: 'eml' });
  });

  it('passes the seed of a new message to its window as text and reads it back', async () => {
    tauri.invoke.mockResolvedValueOnce('compose-1');
    expect(await tauriShell.openCompose({ to: 'a@x.pl' })).toBe('compose-1');
    expect(tauri.invoke).toHaveBeenCalledWith('open_compose', { seed: '{"to":"a@x.pl"}' });
    tauri.invoke.mockResolvedValueOnce('{"to":"a@x.pl"}').mockResolvedValueOnce(null);
    expect(await tauriShell.takeComposeSeed()).toEqual({ to: 'a@x.pl' });
    expect(await tauriShell.takeComposeSeed()).toBeNull();
  });
});

describe('files', () => {
  it('lists the files the person picked and reads one as bytes', async () => {
    tauri.invoke.mockResolvedValueOnce([{ path: '/a.pdf', name: 'a.pdf', size: 3 }]);
    expect(await tauriShell.pickFiles()).toEqual([{ path: '/a.pdf', name: 'a.pdf', size: 3 }]);
    tauri.invoke.mockResolvedValueOnce(new Uint8Array([1, 2, 3]).buffer);
    expect(await tauriShell.readFile('/a.pdf')).toEqual(new Uint8Array([1, 2, 3]));
    expect(tauri.invoke).toHaveBeenLastCalledWith('read_file', { path: '/a.pdf' });
  });

  it('saves a file under its name, opening it or not', async () => {
    tauri.invoke.mockResolvedValue('/Users/anna/zażółć.pdf');
    const bytes = new Uint8Array([1]);
    expect(await tauriShell.saveFile('zażółć.pdf', bytes, true)).toBe('/Users/anna/zażółć.pdf');
    expect(tauri.invoke).toHaveBeenLastCalledWith('save_file', bytes, {
      headers: { 'x-file-name': encodeURIComponent('zażółć.pdf'), 'x-open': '1' },
    });
    await tauriShell.saveFile('a.txt', bytes, false);
    expect(tauri.invoke).toHaveBeenLastCalledWith('save_file', bytes, { headers: { 'x-file-name': 'a.txt', 'x-open': '0' } });
  });
});

describe('tray and lifecycle', () => {
  it('sends the unread count, the labels, the close behaviour and the quit command to the shell', async () => {
    tauri.invoke.mockResolvedValue(undefined);
    await tauriShell.setUnread(3, '3 nowe');
    await tauriShell.setTrayLabels({ open: 'Otwórz', compose: 'Napisz', quit: 'Zakończ' });
    await tauriShell.setCloseToTray(true);
    await tauriShell.quit();
    expect(tauri.invoke.mock.calls).toEqual([
      ['set_unread', { count: 3, tooltip: '3 nowe' }],
      ['set_tray_labels', { labels: { open: 'Otwórz', compose: 'Napisz', quit: 'Zakończ' } }],
      ['set_close_to_tray', { enabled: true }],
      ['quit'],
    ]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
