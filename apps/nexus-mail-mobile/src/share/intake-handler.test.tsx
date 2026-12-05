// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/share/intake-handler.test.tsx
// Responsibility:   Implements intake-handler.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountNative, unmountAll } from '../test-support/native-tree.js';

interface ShareState {
  hasShareIntent: boolean;
  shareIntent: { text?: string | null; webUrl?: string | null; files?: unknown[] | null; meta?: { title?: string } | null };
}

const mocks = vi.hoisted(() => ({
  share: { hasShareIntent: false, shareIntent: {} } as ShareState,
  resetShareIntent: vi.fn(),
  push: vi.fn(),
  identities: [] as { email: string }[],
  composeFromShare: vi.fn<(input: unknown, identity: unknown) => { fields: unknown; files: unknown }>(),
  hand: vi.fn<(fields: unknown, files: unknown) => void>(),
}));

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  ...(await import('../test-support/native-tree.js')).reactShim,
}));
vi.mock('expo-router', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('expo-share-intent', () => ({
  useShareIntentContext: () => ({ ...mocks.share, resetShareIntent: mocks.resetShareIntent }),
}));
vi.mock('../runtime/account-provider', () => ({ useAccount: () => ({ identities: mocks.identities }) }));
vi.mock('./share-intake', () => ({ composeFromShare: mocks.composeFromShare }));
vi.mock('./pending-compose', () => ({ hand: mocks.hand }));

const { IntakeHandler } = await import('./intake-handler.js');

beforeEach(() => {
  mocks.share = { hasShareIntent: false, shareIntent: {} };
  mocks.identities = [{ email: 'anna@example.pl' }, { email: 'inna@example.pl' }];
  for (const mock of [mocks.resetShareIntent, mocks.push, mocks.composeFromShare, mocks.hand]) mock.mockReset();
  mocks.composeFromShare.mockReturnValue({ fields: { subject: 'Temat' }, files: ['plik'] });
});

afterEach(() => {
  unmountAll();
});

describe('what other apps share', () => {
  it('renders nothing and does nothing while nothing is shared', async () => {
    const screen = await mountNative(<IntakeHandler />);
    expect(screen.root).toEqual([]);
    expect(mocks.composeFromShare).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('waits for an account when something is shared before the person has signed in', async () => {
    mocks.share = { hasShareIntent: true, shareIntent: { text: 'Cześć' } };
    mocks.identities = [];
    await mountNative(<IntakeHandler />);
    expect(mocks.composeFromShare).not.toHaveBeenCalled();
    expect(mocks.resetShareIntent).not.toHaveBeenCalled();
  });

  it('opens a new message from the shared text, link and title, for the first identity', async () => {
    mocks.share = {
      hasShareIntent: true,
      shareIntent: { text: 'Cześć', webUrl: 'https://example.pl', files: [{ path: 'a.pdf' }], meta: { title: 'Strona' } },
    };
    await mountNative(<IntakeHandler />);
    expect(mocks.composeFromShare).toHaveBeenCalledWith(
      { text: 'Cześć', webUrl: 'https://example.pl', title: 'Strona', files: [{ path: 'a.pdf' }] },
      { email: 'anna@example.pl' },
    );
    expect(mocks.hand).toHaveBeenCalledWith({ subject: 'Temat' }, ['plik']);
    expect(mocks.resetShareIntent).toHaveBeenCalledTimes(1);
    expect(mocks.push).toHaveBeenCalledWith('/compose?shared=1');
  });

  it('passes no title when the shared content has none', async () => {
    mocks.share = { hasShareIntent: true, shareIntent: { text: 'Cześć' } };
    await mountNative(<IntakeHandler />);
    expect(mocks.composeFromShare).toHaveBeenCalledWith(expect.objectContaining({ title: null }), expect.anything());
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
