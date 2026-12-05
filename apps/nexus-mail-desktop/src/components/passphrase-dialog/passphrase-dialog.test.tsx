// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/passphrase-dialog/passphrase-dialog.test.tsx
// Responsibility:   Implements passphrase-dialog.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { OwnKey } from '@nexus-mail/client-core';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { button, cleanup, click, control, enter, has, press, render, submit, t } from '../../test-support/dom.js';

const crypto = vi.hoisted(() => ({ setPassphraseHandler: vi.fn() }));
vi.mock('../../crypto.js', () => crypto);

const { PassphraseDialog } = await import('./passphrase-dialog.js');
const { translator } = await import('../../test-support/dom.js');

type Ask = (key: OwnKey) => Promise<string | null>;
const key = (over: Partial<OwnKey> = {}) => ({ id: 'k1', emails: ['anna@example.pl'], name: 'Anna', ...over }) as OwnKey;

async function open(forKey = key()) {
  await render(<PassphraseDialog translator={translator} />);
  const handler = crypto.setPassphraseHandler.mock.calls[0]![0] as Ask;
  await act(async () => {
    void handler(forKey);
    await Promise.resolve();
  });
  return handler;
}

beforeEach(() => {
  crypto.setPassphraseHandler.mockReset();
});

afterEach(async () => {
  await cleanup();
});

describe('passphrase dialog', () => {
  it('stays closed until a key needs its passphrase, and registers itself to be asked', async () => {
    await render(<PassphraseDialog translator={translator} />);
    expect(crypto.setPassphraseHandler).toHaveBeenCalledWith(expect.any(Function));
    expect(has(/Hasło/)).toBe(false);
  });

  it('names the key by its address and hands the typed passphrase over', async () => {
    await render(<PassphraseDialog translator={translator} />);
    const handler = crypto.setPassphraseHandler.mock.calls[0]![0] as Ask;
    let answer: Promise<string | null> = Promise.resolve(null);
    await act(async () => {
      answer = handler(key());
      await Promise.resolve();
    });
    expect(document.body.textContent).toContain(t('crypto.passphrasePrompt', { name: 'anna@example.pl' }));
    expect(button(t('crypto.unlock')).disabled).toBe(true);
    await enter(control(t('crypto.generatePassphrase')), 'tajne-haslo-1');
    expect(button(t('crypto.unlock')).disabled).toBe(false);
    await act(async () => {
      button(t('crypto.unlock')).click();
      await Promise.resolve();
    });
    expect(await answer).toBe('tajne-haslo-1');
    expect(document.body.textContent).not.toContain(t('crypto.passphrasePrompt', { name: 'anna@example.pl' }));
  });

  it('submits with the keyboard, but not an empty passphrase', async () => {
    await render(<PassphraseDialog translator={translator} />);
    const handler = crypto.setPassphraseHandler.mock.calls[0]![0] as Ask;
    let answer: Promise<string | null> = Promise.resolve(null);
    await act(async () => {
      answer = handler(key({ emails: [], name: 'Anna S' }));
      await Promise.resolve();
    });
    expect(document.body.textContent).toContain(t('crypto.passphrasePrompt', { name: 'Anna S' }));
    const form = control(t('crypto.generatePassphrase')).closest('form')!;
    await submit(form);
    expect(document.body.textContent).toContain('Anna S');
    await enter(control(t('crypto.generatePassphrase')), 'haslo-haslo');
    await submit(form);
    expect(await answer).toBe('haslo-haslo');
  });

  it('answers "no passphrase" when the person cancels or closes the dialog', async () => {
    await render(<PassphraseDialog translator={translator} />);
    const handler = crypto.setPassphraseHandler.mock.calls[0]![0] as Ask;
    for (const close of ['cancel', 'escape', 'cross'] as const) {
      let answer: Promise<string | null> = Promise.resolve('unset');
      await act(async () => {
        answer = handler(key());
        await Promise.resolve();
      });
      if (close === 'cancel') await click(button(t('actions.cancel')));
      else if (close === 'escape') await press(control(t('crypto.generatePassphrase')), 'Escape');
      else await click(button(t('actions.close')));
      expect(await answer).toBeNull();
    }
  });

  it('forgets what was typed when the next key is asked for, and stops listening when it is removed', async () => {
    const handler = await open();
    await enter(control(t('crypto.generatePassphrase')), 'first-one');
    await act(async () => {
      void handler(key({ id: 'k2' }));
      await Promise.resolve();
    });
    expect((control(t('crypto.generatePassphrase')) as HTMLInputElement).value).toBe('');
    await cleanup();
    expect(crypto.setPassphraseHandler).toHaveBeenLastCalledWith(null);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
