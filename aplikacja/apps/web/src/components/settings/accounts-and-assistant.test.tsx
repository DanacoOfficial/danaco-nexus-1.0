// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AssistantPolicy } from '../../client/assistant-policy';
import type { ExternalAccount, ExternalCapabilities } from '../../client/external-accounts';
import { messages } from '../../i18n/messages';
import { AssistantSection } from './assistant-section';
import { ExternalAccountsSection } from './external-accounts-section';

const t = messages('pl');

const gmail: ExternalAccount = {
  id: 'x1',
  kind: 'gmail',
  email: 'ala@gmail.com',
  displayName: 'ala@gmail.com',
  status: 'active',
};
const imap: ExternalAccount = {
  id: 'x2',
  kind: 'imap',
  email: 'jan@example.pl',
  displayName: 'Praca',
  status: 'reauth_required',
};
const CAPABILITIES: ExternalCapabilities = {
  enabled: true,
  maxAccounts: 10,
  providers: { imap: true, ews: true, gmail: true, microsoft: true },
};

function accounts(list: ExternalAccount[], capabilities = CAPABILITIES) {
  const api = {
    list: vi.fn(() => Promise.resolve(list)),
    capabilities: vi.fn(() => Promise.resolve(capabilities)),
    rename: vi.fn(() => Promise.resolve()),
    remove: vi.fn(() => Promise.resolve()),
    updatePassword: vi.fn(() => Promise.resolve(imap)),
    startOAuth: vi.fn(() => Promise.resolve('https://accounts.example/consent')),
    discover: vi.fn(() => Promise.resolve([])),
    addWithPassword: vi.fn(),
  };
  render(<ExternalAccountsSection t={t} api={api as never} />);
  return api;
}

afterEach(cleanup);

describe('ExternalAccountsSection', () => {
  it('lists the accounts with their state and opens the wizard', async () => {
    accounts([gmail, imap]);
    expect(await screen.findByText('ala@gmail.com')).toBeTruthy();
    expect(screen.getByText('jan@example.pl')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe(t.accountNeedsSignIn);
    fireEvent.click(await screen.findByText(t.unifiedAddAccount));
    expect(await screen.findByLabelText(t.wizardAddress)).toBeTruthy();
    fireEvent.click(screen.getByLabelText(t.close));
    await waitFor(() => {
      expect(screen.queryByLabelText(t.wizardAddress)).toBeNull();
    });
  });

  it('says there are no accounts and that the feature is off when it is', async () => {
    accounts([], { ...CAPABILITIES, enabled: false });
    expect(await screen.findByText(t.accountsEmpty)).toBeTruthy();
    expect(await screen.findByText(t.wizardUnavailable)).toBeTruthy();
    expect((screen.getByText(t.unifiedAddAccount) as HTMLButtonElement).disabled).toBe(true);
  });

  it('renames an account only when the name changed', async () => {
    const api = accounts([gmail, imap]);
    const field = (await screen.findAllByLabelText(t.accountRename))[1]!;
    fireEvent.submit(field.closest('form')!);
    expect(api.rename).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: ' Dom ' } });
    fireEvent.submit(field.closest('form')!);
    await waitFor(() => {
      expect(api.rename).toHaveBeenCalledWith('x2', 'Dom');
    });
    await waitFor(() => {
      expect(api.list).toHaveBeenCalledTimes(2);
    });
  });

  it('asks twice before removing an account', async () => {
    const api = accounts([gmail]);
    fireEvent.click(await screen.findByText(t.accountRemove));
    expect(api.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(t.cancel));
    fireEvent.click(screen.getByText(t.accountRemove));
    fireEvent.click(screen.getAllByText(t.accountRemove)[1]!);
    await waitFor(() => {
      expect(api.remove).toHaveBeenCalledWith('x1');
    });
  });

  it('signs in again through the provider and changes the password of a password account', async () => {
    const api = accounts([{ ...gmail, status: 'reauth_required' }, imap]);
    const assign = vi.fn();
    const original = window.location;
    Object.defineProperty(window, 'location', { configurable: true, value: { ...original, assign } });
    try {
      fireEvent.click(await screen.findByText(t.accountSignInAgain));
      await waitFor(() => {
        expect(assign).toHaveBeenCalledWith('https://accounts.example/consent');
      });
      expect(api.startOAuth).toHaveBeenCalledWith('google', 'ala@gmail.com');
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: original });
    }
    const password = screen.getByLabelText(t.accountNewPassword);
    fireEvent.submit(password.closest('form')!);
    expect(api.updatePassword).not.toHaveBeenCalled();
    fireEvent.change(password, { target: { value: 'nowe' } });
    fireEvent.submit(password.closest('form')!);
    await waitFor(() => {
      expect(api.updatePassword).toHaveBeenCalledWith('x2', 'nowe');
    });
  });

  it('signs a Microsoft account in again with the Microsoft application', async () => {
    const api = accounts([{ ...gmail, kind: 'microsoft', status: 'reauth_required' }]);
    const original = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...original, assign: vi.fn() },
    });
    try {
      fireEvent.click(await screen.findByText(t.accountSignInAgain));
      await waitFor(() => {
        expect(api.startOAuth).toHaveBeenCalledWith('microsoft', 'ala@gmail.com');
      });
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: original });
    }
  });

  it('shows a problem when a change fails and when the list cannot be read', async () => {
    const api = accounts([imap]);
    api.rename.mockRejectedValueOnce(new Error('down'));
    const field = await screen.findByLabelText(t.accountRename);
    fireEvent.change(field, { target: { value: 'Inna' } });
    fireEvent.submit(field.closest('form')!);
    expect((await screen.findByText(t.error)).getAttribute('role')).toBe('alert');
    cleanup();
    const failing = {
      list: vi.fn(() => Promise.reject(new Error('down'))),
      capabilities: vi.fn(() => Promise.reject(new Error('down'))),
    };
    render(<ExternalAccountsSection t={t} api={failing as never} />);
    expect((await screen.findAllByRole('alert'))[0]?.textContent).toBe(t.error);
  });
});

describe('AssistantSection', () => {
  const policy = (overrides: Partial<AssistantPolicy> = {}): AssistantPolicy => ({
    localOnly: false,
    organizationLocalOnly: false,
    userLocalOnly: false,
    ...overrides,
  });

  it('shows the choice and saves it', async () => {
    const api = {
      get: vi.fn(() => Promise.resolve(policy())),
      setLocalOnly: vi.fn(() => Promise.resolve(policy({ localOnly: true, userLocalOnly: true }))),
    };
    render(<AssistantSection t={t} api={api} />);
    expect(screen.getByText(t.loading)).toBeTruthy();
    const box = (await screen.findByLabelText(new RegExp(t.assistantLocalOnly))) as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(screen.getByText(t.assistantLocalOnlyHint)).toBeTruthy();
    fireEvent.click(box);
    await waitFor(() => {
      expect(box.checked).toBe(true);
    });
    expect(api.setLocalOnly).toHaveBeenCalledWith(true);
  });

  it('does not let a member lift the rule of the organization', async () => {
    const api = {
      get: vi.fn(() => Promise.resolve(policy({ localOnly: true, organizationLocalOnly: true }))),
      setLocalOnly: vi.fn(),
    };
    render(<AssistantSection t={t} api={api} />);
    const box = (await screen.findByLabelText(new RegExp(t.assistantLocalOnly))) as HTMLInputElement;
    expect(box.disabled).toBe(true);
    expect(screen.getByText(t.assistantLocalOnlyByOrganization)).toBeTruthy();
  });

  it('reports a setting that cannot be read or saved', async () => {
    const failing = { get: vi.fn(() => Promise.reject(new Error('down'))), setLocalOnly: vi.fn() };
    render(<AssistantSection t={t} api={failing} />);
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
    cleanup();
    const api = {
      get: vi.fn(() => Promise.resolve(policy())),
      setLocalOnly: vi.fn(() => Promise.reject(new Error('down'))),
    };
    render(<AssistantSection t={t} api={api} />);
    fireEvent.click(await screen.findByLabelText(new RegExp(t.assistantLocalOnly)));
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
  });
});
