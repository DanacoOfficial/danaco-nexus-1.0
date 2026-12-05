// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/backup-section.test.ts
// Responsibility:   Implements backup-section.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import {
  defineBackupSection,
  type NexusBackupSection,
} from '../src/pages/settings/backup-section.js';
import { decryptBackup } from '../src/profile-backup.js';
import { button, click, FakeBridge, install, mount, settle, textOf, until } from './support.js';

defineBackupSection();

let bridge: FakeBridge;
let saved: { name: string; blob: Blob }[];

beforeEach(() => {
  bridge = install();
  saved = [];
});
afterEach(() => {
  document.body.replaceChildren();
});

const PASSWORD = 'correct horse battery';

function section(): NexusBackupSection {
  const element = mount<NexusBackupSection>('nexus-backup-section');
  element.iterations = 100_000;
  element.download = (name, blob) => saved.push({ name, blob });
  return element;
}

describe('backup section', () => {
  it('explains the backup and offers saving and restoring', async () => {
    const element = section();
    await settle(element);
    const text = textOf(element);
    expect(text).toContain('Profile backup');
    expect(text).toContain('encrypted with your password');
    expect(text).toContain('Nexus cannot recover a lost password');
    expect(button(element, 'Save backup')).toBeTruthy();
    expect(button(element, 'Restore from file')).toBeTruthy();
    expect(element.querySelectorAll('nx-text-field[type="password"]')).toHaveLength(2);
  });

  it('refuses a short password and a repeated one that differs', async () => {
    const element = section();
    element.password = 'short';
    element.repeat = 'short';
    await element.save();
    expect(element.outcome).toEqual({
      tone: 'danger',
      message: 'The password needs at least 12 characters.',
    });
    element.password = PASSWORD;
    element.repeat = 'another password';
    await element.save();
    expect(element.outcome?.message).toBe('The passwords differ.');
    expect(saved).toHaveLength(0);
    expect(bridge.listCollections).not.toHaveBeenCalled();
  });

  it('saves a file that only the password opens', async () => {
    bridge.collections = [{ id: 'c1', name: 'Travel', items: [] }];
    bridge.darkVariant = 'amoled';
    const element = section();
    element.password = PASSWORD;
    element.repeat = PASSWORD;
    await element.save(new Date('2026-10-12T10:11:12.000Z'));
    expect(element.outcome).toEqual({ tone: 'success', message: 'Backup saved.' });
    expect(saved).toHaveLength(1);
    expect(saved[0]?.name).toBe('nexus-one-backup-2026-10-12-10-11-12.json');
    const text = await saved[0]!.blob.text();
    expect(text).not.toContain('Travel');
    const data = await decryptBackup(JSON.parse(text), PASSWORD);
    expect(data.collections[0]?.name).toBe('Travel');
    expect(data.darkVariant).toBe('amoled');
  });

  it('shows the error when the profile data cannot be read', async () => {
    bridge.listWorkspaces.mockRejectedValueOnce(new Error('prefs'));
    const element = section();
    element.password = PASSWORD;
    element.repeat = PASSWORD;
    await element.save();
    expect(element.outcome?.tone).toBe('danger');
    expect(element.outcome?.message).toBe('Something went wrong');
    expect(element.busy).toBe(false);
  });

  it('restores a saved file and reports what came back', async () => {
    bridge.collections = [{ id: 'c1', name: 'Travel', items: [] }];
    bridge.workspaces = [
      {
        id: 'w1',
        name: 'Work',
        updatedAt: '',
        tabs: [{ url: 'https://a.example/', title: 'A', pinned: false }],
      },
    ];
    const element = section();
    element.password = PASSWORD;
    element.repeat = PASSWORD;
    await element.save();
    const file = new File([saved[0]!.blob], 'backup.json');

    bridge.collections = [];
    bridge.workspaces = [];
    await element.restoreFrom(file);
    expect(element.outcome).toEqual({
      tone: 'success',
      message: 'Restored: 1 collections, 1 workspaces.',
    });
    expect(bridge.collections.map((c) => c.name)).toEqual(['Travel']);
    expect(bridge.workspaces.map((w) => w.name)).toEqual(['Work']);
  });

  it('mentions a profile kind it could not change', async () => {
    const element = section();
    element.password = PASSWORD;
    element.repeat = PASSWORD;
    await element.save();
    bridge.profileKind = 'business';
    await element.restoreFrom(new File([saved[0]!.blob], 'backup.json'));
    expect(element.outcome?.message).toContain('The profile kind was left as it is.');
  });

  it('refuses a wrong password, a foreign file and text that is not JSON', async () => {
    const element = section();
    element.password = PASSWORD;
    element.repeat = PASSWORD;
    await element.save();
    const backup = new File([saved[0]!.blob], 'backup.json');

    element.password = 'a different password';
    await element.restoreFrom(backup);
    expect(element.outcome?.message).toBe('Wrong password or damaged file.');

    await element.restoreFrom(new File(['{"format":"other"}'], 'x.json'));
    expect(element.outcome?.message).toBe('This is not a Nexus One backup.');
    await element.restoreFrom(new File(['not json'], 'x.json'));
    expect(element.outcome?.message).toBe('This is not a Nexus One backup.');
    expect(bridge.createCollection).not.toHaveBeenCalled();
    expect(element.busy).toBe(false);
  });

  it('chooses a file through the hidden input and needs a password first', async () => {
    const element = section();
    await settle(element);
    expect(button(element, 'Restore from file').hasAttribute('disabled')).toBe(true);
    element.password = PASSWORD;
    element.repeat = PASSWORD;
    await element.save();
    await settle(element);
    expect(button(element, 'Restore from file').hasAttribute('disabled')).toBe(false);

    const input = element.querySelector<HTMLInputElement>('.backup-file')!;
    const transfer = new DataTransfer();
    transfer.items.add(new File([saved[0]!.blob], 'backup.json'));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change'));
    await until(() => element.outcome?.message.startsWith('Restored') === true);
    expect(input.value).toBe('');
    click(button(element, 'Save backup'));
    await until(() => saved.length === 2);
  });

  it('takes the password from the fields and opens the file chooser from the restore button', async () => {
    const element = section();
    await settle(element);
    const [password, repeat] = element.querySelectorAll('nx-text-field');
    password!.dispatchEvent(
      new CustomEvent('nx-input', { detail: { value: PASSWORD }, bubbles: true }),
    );
    repeat!.dispatchEvent(new CustomEvent('nx-input', { detail: { value: 'typed again' } }));
    expect(element.password).toBe(PASSWORD);
    expect(element.repeat).toBe('typed again');
    await settle(element);
    const input = element.querySelector<HTMLInputElement>('.backup-file')!;
    let chooser = 0;
    input.click = () => void (chooser += 1);
    click(button(element, 'Restore from file'));
    expect(chooser).toBe(1);
    // Closing the chooser without a file restores nothing.
    input.dispatchEvent(new Event('change'));
    await settle(element);
    expect(element.outcome).toBeUndefined();
    expect(bridge.createCollection).not.toHaveBeenCalled();
  });

  it('hands the saved file to the browser as a download by default', async () => {
    const element = mount<NexusBackupSection>('nexus-backup-section');
    const clicked: string[] = [];
    const original = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      clicked.push(this.download);
    };
    try {
      element.download('nexus-one-backup.json', new Blob(['{}']));
    } finally {
      HTMLAnchorElement.prototype.click = original;
    }
    expect(clicked).toEqual(['nexus-one-backup.json']);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
