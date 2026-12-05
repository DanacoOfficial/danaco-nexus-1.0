// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/compose-window/compose-protection.test.tsx
// Responsibility:   Implements compose-protection.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { ComposeSession, CryptoService, RecipientKey } from '@nexus-mail/client-core';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { check, cleanup, control, enter, has, render, t, translator } from '../../test-support/dom.js';
import { ComposeProtection } from './compose-protection.js';

type Protection = { encrypt: boolean; sign: boolean; protocol: 'openpgp' | 'smime' };

function build(over: { protection?: Protection; to?: string; cc?: string; own?: string[] } = {}) {
  const session = {
    fields: { to: over.to ?? '', cc: over.cc ?? '', bcc: '', ...(over.protection ? { protection: over.protection } : {}) },
    update: vi.fn((_patch: unknown) => undefined),
  };
  const recipientKeys = vi.fn((_addresses: string[], _protocol: string) => Promise.resolve<RecipientKey[]>([]));
  const service = {
    recipientKeys,
    snapshot: () => ({ own: (over.own ?? ['openpgp']).map((protocol) => ({ protocol })) }),
  };
  return { session, service, recipientKeys };
}

const mount = (parts: ReturnType<typeof build>) =>
  render(
    <ComposeProtection
      session={parts.session as unknown as ComposeSession}
      service={parts.service as unknown as CryptoService}
      translator={translator}
    />,
  );

const advance = async (milliseconds: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(async () => {
  await cleanup();
  vi.useRealTimers();
});

describe('protection of a message', () => {
  it('starts with neither encryption nor signature, OpenPGP chosen, and asks for no keys', async () => {
    const parts = build({ to: 'ola@example.pl' });
    await mount(parts);
    expect((control(t('crypto.protocol')) as HTMLSelectElement).value).toBe('openpgp');
    expect((control(t('crypto.encrypt')) as HTMLInputElement).checked).toBe(false);
    expect((control(t('crypto.sign')) as HTMLInputElement).checked).toBe(false);
    await advance(1000);
    expect(parts.recipientKeys).not.toHaveBeenCalled();
    expect(has(t('crypto.draftNote'))).toBe(false);
  });

  it('writes each choice to the message, keeping the others', async () => {
    const parts = build({ protection: { encrypt: false, sign: true, protocol: 'openpgp' } });
    await mount(parts);
    await check(control(t('crypto.encrypt')) as HTMLInputElement, true);
    expect(parts.session.update).toHaveBeenLastCalledWith({ protection: { encrypt: true, sign: true, protocol: 'openpgp' } });
    await check(control(t('crypto.sign')) as HTMLInputElement, false);
    expect(parts.session.update).toHaveBeenLastCalledWith({ protection: { encrypt: false, sign: false, protocol: 'openpgp' } });
    await enter(control(t('crypto.protocol')), 'smime');
    expect(parts.session.update).toHaveBeenLastCalledWith({ protection: { encrypt: false, sign: true, protocol: 'smime' } });
  });

  it('names the recipients that have a key and those that have none, after a pause in typing', async () => {
    const parts = build({ protection: { encrypt: true, sign: false, protocol: 'smime' }, to: 'Ola <ola@example.pl>, bad', cc: 'ewa@example.pl', own: ['smime'] });
    parts.recipientKeys.mockResolvedValue([
      { email: 'ola@example.pl', key: 'cert', source: 'imported', verified: false },
      { email: 'ewa@example.pl', key: null, source: null, verified: false },
    ]);
    await mount(parts);
    expect(parts.recipientKeys).not.toHaveBeenCalled();
    await advance(400);
    expect(parts.recipientKeys).toHaveBeenCalledWith(['ola@example.pl', 'ewa@example.pl'], 'smime');
    expect(has(t('crypto.recipientReady', { address: 'ola@example.pl' }))).toBe(true);
    expect(has(t('crypto.recipientMissing', { address: 'ewa@example.pl' }))).toBe(true);
    expect(has(t('crypto.draftNote'))).toBe(true);
  });

  it('shows no recipients when the lookup fails or when there is no address', async () => {
    const failing = build({ protection: { encrypt: true, sign: false, protocol: 'openpgp' }, to: 'ola@example.pl' });
    failing.recipientKeys.mockRejectedValue(new Error('offline'));
    await mount(failing);
    await advance(400);
    expect(failing.recipientKeys).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('li')).toHaveLength(0);
    await cleanup();
    const empty = build({ protection: { encrypt: true, sign: false, protocol: 'openpgp' } });
    await mount(empty);
    await advance(400);
    expect(empty.recipientKeys).not.toHaveBeenCalled();
  });

  it('drops the answer of a lookup that finished after the screen was removed', async () => {
    const parts = build({ protection: { encrypt: true, sign: false, protocol: 'openpgp' }, to: 'ola@example.pl' });
    let finish: (value: RecipientKey[]) => void = () => undefined;
    parts.recipientKeys.mockReturnValue(
      new Promise<RecipientKey[]>((resolve) => {
        finish = resolve;
      }),
    );
    await mount(parts);
    await advance(400);
    await cleanup();
    await act(async () => {
      finish([{ email: 'ola@example.pl', key: 'k', source: null, verified: false }]);
      await Promise.resolve();
    });
    expect(has(t('crypto.recipientReady', { address: 'ola@example.pl' }))).toBe(false);
  });

  it('warns when the person has no key of the chosen protocol', async () => {
    const parts = build({ protection: { encrypt: false, sign: true, protocol: 'smime' }, own: ['openpgp'] });
    await mount(parts);
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(t('crypto.noOwnKey'));
    await cleanup();
    await mount(build({ protection: { encrypt: false, sign: true, protocol: 'openpgp' }, own: ['openpgp'] }));
    expect(document.querySelector('[role="alert"]')).toBeNull();
    await cleanup();
    await mount(build({ own: [] }));
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
