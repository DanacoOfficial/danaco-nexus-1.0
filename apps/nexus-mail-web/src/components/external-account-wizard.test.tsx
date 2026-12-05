// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/external-account-wizard.test.tsx
// Responsibility:   Implements external-account-wizard.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type DiscoveredSetup,
  type ExternalCapabilities,
  ExternalApiError,
} from '../client/external-accounts';
import { messages } from '../i18n/messages';
import { ExternalAccountWizard, type ExternalAccountWizardProps } from './external-account-wizard';

const t = messages('pl');

const CAPABILITIES: ExternalCapabilities = {
  enabled: true,
  maxAccounts: 10,
  providers: { imap: true, ews: true, gmail: true, microsoft: false },
};

const imapSetup: DiscoveredSetup = {
  source: 'autoconfig',
  confidence: 'high',
  kind: 'imap',
  imap: { host: 'imap.example.pl', port: 993, security: 'tls' },
  smtp: { host: 'smtp.example.pl', port: 587, security: 'starttls' },
  usernameIsAddress: false,
};

function setup(setups: DiscoveredSetup[], overrides: Partial<ExternalAccountWizardProps> = {}) {
  const api = {
    discover: vi.fn(() => Promise.resolve(setups)),
    startOAuth: vi.fn(() => Promise.resolve('https://accounts.example/consent')),
    addWithPassword: vi.fn(() =>
      Promise.resolve({
        id: 'x1',
        kind: 'imap' as const,
        email: 'jan@example.pl',
        displayName: 'jan',
        status: 'active' as const,
      }),
    ),
  };
  const props: ExternalAccountWizardProps = {
    t,
    api,
    capabilities: CAPABILITIES,
    onClose: vi.fn(),
    onAdded: vi.fn(),
    navigate: vi.fn(),
    ...overrides,
  };
  render(<ExternalAccountWizard {...props} />);
  return { api, props };
}

async function detect(address = 'jan@example.pl') {
  fireEvent.change(screen.getByLabelText(t.wizardAddress), { target: { value: address } });
  fireEvent.click(screen.getByText(t.wizardDetect));
  await screen.findByText(t.wizardMethod);
}

afterEach(cleanup);

describe('ExternalAccountWizard', () => {
  it('detects the settings, fills the server fields and adds an IMAP account with its password', async () => {
    const { api, props } = setup([imapSetup]);
    await detect();
    expect((screen.getByLabelText(t.wizardImapHost) as HTMLInputElement).value).toBe('imap.example.pl');
    expect((screen.getByLabelText(t.wizardSmtpHost) as HTMLInputElement).value).toBe('smtp.example.pl');
    expect((screen.getByLabelText(t.wizardUsername) as HTMLInputElement).value).toBe('jan');
    fireEvent.change(screen.getByLabelText(t.wizardPassword), { target: { value: 'tajne' } });
    fireEvent.change(screen.getByLabelText(t.wizardDisplayName), { target: { value: 'Praca' } });
    fireEvent.click(screen.getByText(t.wizardSave));
    await waitFor(() => {
      expect(props.onAdded).toHaveBeenCalled();
    });
    expect(api.addWithPassword).toHaveBeenCalledWith({
      kind: 'imap',
      imap: { host: 'imap.example.pl', port: 993, security: 'tls' },
      smtp: { host: 'smtp.example.pl', port: 587, security: 'starttls' },
      email: 'jan@example.pl',
      username: 'jan',
      password: 'tajne',
      displayName: 'Praca',
    });
    expect(props.onClose).toHaveBeenCalled();
  });

  it('lets the person edit the servers by hand', async () => {
    const { api } = setup([imapSetup]);
    await detect();
    fireEvent.change(screen.getByLabelText(t.wizardImapHost), { target: { value: ' mail.example.pl ' } });
    fireEvent.change(screen.getByLabelText(`${t.wizardImapHost}: ${t.wizardPort}`), {
      target: { value: '143' },
    });
    fireEvent.change(screen.getByLabelText(`${t.wizardImapHost}: ${t.wizardSecurity}`), {
      target: { value: 'starttls' },
    });
    fireEvent.change(screen.getByLabelText(`${t.wizardSmtpHost}: ${t.wizardSecurity}`), {
      target: { value: 'tls' },
    });
    fireEvent.change(screen.getByLabelText(t.wizardPassword), { target: { value: 'x' } });
    fireEvent.click(screen.getByText(t.wizardSave));
    await waitFor(() => {
      expect(api.addWithPassword).toHaveBeenCalledWith(
        expect.objectContaining({
          imap: { host: 'mail.example.pl', port: 143, security: 'starttls' },
          smtp: expect.objectContaining({ security: 'tls' }),
        }),
      );
    });
  });

  it('offers the provider sign-in for Gmail and sends the browser to the consent page', async () => {
    const { api, props } = setup([{ ...imapSetup, kind: 'gmail', source: 'known', usernameIsAddress: true }]);
    await detect('ala@gmail.com');
    expect(screen.getByLabelText(t.wizardGoogle)).toBeTruthy();
    fireEvent.click(screen.getByText(t.wizardGoogle, { selector: 'button' }));
    await waitFor(() => {
      expect(props.navigate).toHaveBeenCalledWith('https://accounts.example/consent');
    });
    expect(api.startOAuth).toHaveBeenCalledWith('google', 'ala@gmail.com');
    expect(api.addWithPassword).not.toHaveBeenCalled();
  });

  it('says so when the provider sign-in is not set up and still allows a password', async () => {
    setup([{ ...imapSetup, kind: 'microsoft', source: 'known', usernameIsAddress: true }]);
    await detect('ala@outlook.com');
    expect(screen.getByText(t.wizardProviderUnavailable)).toBeTruthy();
    expect(screen.queryByLabelText(t.wizardMicrosoft)).toBeNull();
    expect(screen.getByLabelText(t.wizardImap)).toBeTruthy();
  });

  it('adds an Exchange server account', async () => {
    const { api } = setup([]);
    await detect('jan@contoso.pl');
    expect(screen.getByText(t.wizardNoSetup)).toBeTruthy();
    fireEvent.click(screen.getByLabelText(t.wizardEws));
    fireEvent.change(screen.getByLabelText(t.wizardEwsUrl), {
      target: { value: ' https://mail.contoso.pl/EWS/Exchange.asmx ' },
    });
    fireEvent.change(screen.getByLabelText(t.wizardUsername), { target: { value: 'CONTOSO\\jan' } });
    fireEvent.change(screen.getByLabelText(t.wizardPassword), { target: { value: 'x' } });
    fireEvent.click(screen.getByText(t.wizardSave));
    await waitFor(() => {
      expect(api.addWithPassword).toHaveBeenCalledWith({
        kind: 'ews',
        url: 'https://mail.contoso.pl/EWS/Exchange.asmx',
        email: 'jan@contoso.pl',
        username: 'CONTOSO\\jan',
        password: 'x',
      });
    });
  });

  it('warns about settings that were only guessed and goes back to the address', async () => {
    setup([{ ...imapSetup, confidence: 'guess', source: 'mx', usernameIsAddress: true }]);
    await detect();
    expect(screen.getByText(t.wizardGuess)).toBeTruthy();
    expect((screen.getByLabelText(t.wizardUsername) as HTMLInputElement).value).toBe('jan@example.pl');
    fireEvent.click(screen.getByText(t.wizardBack));
    expect(screen.getByText(t.wizardDetect)).toBeTruthy();
  });

  it.each([
    ['external-account/auth', 'wizardErrorAuth'],
    ['external-account/unreachable', 'wizardErrorUnreachable'],
    ['external-account/protocol', 'wizardErrorUnreachable'],
    ['external-account/forbidden-host', 'wizardErrorForbidden'],
    ['external-account-exists', 'wizardErrorExists'],
    ['external-account-limit', 'wizardErrorLimit'],
    ['provider-not-configured', 'wizardProviderUnavailable'],
    ['other', 'wizardErrorGeneric'],
  ] as const)('explains the refusal %s', async (type, key) => {
    const { api } = setup([imapSetup]);
    await detect();
    api.addWithPassword.mockRejectedValueOnce(new ExternalApiError(409, type));
    fireEvent.change(screen.getByLabelText(t.wizardPassword), { target: { value: 'x' } });
    fireEvent.click(screen.getByText(t.wizardSave));
    expect((await screen.findByRole('alert')).textContent).toBe(t[key]);
  });

  it('reports a lookup that fails for another reason', async () => {
    const { api } = setup([]);
    api.discover.mockRejectedValueOnce(new Error('network'));
    fireEvent.change(screen.getByLabelText(t.wizardAddress), { target: { value: 'jan@example.pl' } });
    fireEvent.click(screen.getByText(t.wizardDetect));
    expect((await screen.findByRole('alert')).textContent).toBe(t.wizardErrorGeneric);
  });

  it('says when accounts at other providers are not available', () => {
    setup([], { capabilities: { ...CAPABILITIES, enabled: false } });
    expect(screen.getByText(t.wizardUnavailable)).toBeTruthy();
    expect(screen.queryByLabelText(t.wizardAddress)).toBeNull();
  });

  it('sends the browser to the page of the provider with the default navigation', async () => {
    const assign = vi.fn();
    const original = window.location;
    Object.defineProperty(window, 'location', { configurable: true, value: { ...original, assign } });
    try {
      const api = {
        discover: vi.fn(() =>
          Promise.resolve([
            { ...imapSetup, kind: 'gmail' as const, source: 'known' as const, usernameIsAddress: true },
          ]),
        ),
        startOAuth: vi.fn(() => Promise.resolve('https://accounts.example/consent')),
        addWithPassword: vi.fn(),
      };
      render(
        <ExternalAccountWizard
          t={t}
          api={api as never}
          capabilities={CAPABILITIES}
          onClose={vi.fn()}
          onAdded={vi.fn()}
        />,
      );
      await detect('ala@gmail.com');
      fireEvent.click(screen.getByText(t.wizardGoogle, { selector: 'button' }));
      await waitFor(() => {
        expect(assign).toHaveBeenCalledWith('https://accounts.example/consent');
      });
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: original });
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
