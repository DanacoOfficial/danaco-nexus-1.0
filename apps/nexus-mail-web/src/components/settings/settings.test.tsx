// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/settings.test.tsx
// Responsibility:   Implements settings.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import {
  DEFAULT_SETTINGS,
  type Delegate,
  type MailApi,
  type TemplatesApi,
  type UserSettings,
} from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, type Mock, vi } from 'vitest';
import { messages } from '../../i18n/messages';
import { identity } from '../test-support/fixtures';
import { AppearanceSection } from './appearance-section';
import { CategoriesSection } from './categories-section';
import type { SettingsContext } from './context';
import { DelegationSection } from './delegation-section';
import { IdentitiesSection } from './identities-section';
import { NotificationsSection } from './notifications-section';
import { OfflineSection } from './offline-section';
import { SendingSection } from './sending-section';
import { SettingsPage } from './settings-page';
import { ShortcutsSection } from './shortcuts-section';
import { TemplatesSection } from './templates-section';

vi.mock('../rich-editor', async () => {
  const react = await import('react');
  interface FakeProps {
    t: Record<string, string>;
    initialHtml: string;
    editorRef: { current: unknown };
    onChange: () => void;
  }
  return {
    RichEditor: ({ t: texts, initialHtml, editorRef, onChange }: FakeProps) => {
      const state = react.useRef({ html: initialHtml });
      editorRef.current = { getHTML: () => state.current.html };
      return react.createElement('textarea', {
        'aria-label': texts['messageBody'],
        onChange: (event: { target: { value: string } }) => {
          state.current.html = `<p>${event.target.value}</p>`;
          onChange();
        },
      });
    },
  };
});

const t = messages('pl');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

type Doubles<T> = {
  [K in keyof T]: T[K] extends (...args: infer A) => infer R ? Mock<(...args: A) => R> : T[K];
};
type TestContext = Omit<SettingsContext, 'mail' | 'templates'> & {
  mail: Doubles<MailApi>;
  templates: Doubles<TemplatesApi>;
};

const doubles = (ctx: SettingsContext) => ctx as unknown as TestContext;

function context(overrides: Partial<SettingsContext> = {}): SettingsContext {
  return {
    t,
    locale: 'pl-PL',
    email: 'jan@example.com',
    settings: DEFAULT_SETTINGS,
    settingsError: false,
    updateSettings: vi.fn(() => Promise.resolve()),
    mail: {
      saveIdentity: vi.fn(() => Promise.resolve('i1')),
      deleteIdentity: vi.fn(() => Promise.resolve()),
      sieveScript: vi.fn(() => Promise.resolve(null)),
      saveSieveScript: vi.fn(() => Promise.resolve()),
      vacation: vi.fn(() => Promise.resolve(undefined)),
      setVacation: vi.fn(() => Promise.resolve()),
    } as never,
    sharing: null,
    templates: {
      list: vi.fn(() => Promise.resolve([])),
      save: vi.fn(() => Promise.resolve('m1')),
      remove: vi.fn(() => Promise.resolve()),
    } as never,
    appPasswords: { list: vi.fn(() => Promise.resolve([])), create: vi.fn(), revoke: vi.fn() } as never,
    mailboxes: [],
    folderActions: {
      create: vi.fn(),
      rename: vi.fn(),
      move: vi.fn(),
      subscribe: vi.fn(),
      remove: vi.fn(),
    } as never,
    identities: () => Promise.resolve([identity]),
    notifications: { supported: true, state: 'off', enable: vi.fn() },
    outbox: {
      list: vi.fn(() => Promise.resolve([])),
      retry: vi.fn(() => Promise.resolve()),
      remove: vi.fn(() => Promise.resolve()),
    },
    clearLocalCopy: vi.fn(() => Promise.resolve()),
    online: true,
    connectHost: 'mail.example.com',
    zone: 'Europe/Warsaw',
    calendars: [],
    onClose: vi.fn(),
    ...overrides,
  };
}

const withSettings = (change: Partial<UserSettings>) => ({ ...DEFAULT_SETTINGS, ...change });

describe('appearance', () => {
  it('stores each choice at once', () => {
    const ctx = context();
    render(<AppearanceSection {...ctx} />);
    fireEvent.change(screen.getByLabelText(t.density), { target: { value: 'compact' } });
    fireEvent.change(screen.getByLabelText(t.readingPane), { target: { value: 'bottom' } });
    fireEvent.change(screen.getByLabelText(t.language), { target: { value: 'en' } });
    fireEvent.click(screen.getByLabelText(t.showConversations));
    expect(ctx.updateSettings).toHaveBeenNthCalledWith(1, { density: 'compact' });
    expect(ctx.updateSettings).toHaveBeenNthCalledWith(2, { readingPane: 'bottom' });
    expect(ctx.updateSettings).toHaveBeenNthCalledWith(3, { language: 'en' });
    expect(ctx.updateSettings).toHaveBeenNthCalledWith(4, { conversations: false });
  });
});

describe('sending', () => {
  it('sets the undo window, the read receipt policy and the phishing report address', () => {
    const ctx = context({ settings: withSettings({ phishingReportAddress: 'abuse@example.com' }) });
    render(<SendingSection {...ctx} />);
    fireEvent.change(screen.getByRole('slider'), { target: { value: '30' } });
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({ undoSeconds: 30 });
    fireEvent.change(screen.getByLabelText(t.receiptPolicy), { target: { value: 'never' } });
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({ receiptPolicy: 'never' });
    const address = screen.getByLabelText(t.phishingAddress) as HTMLInputElement;
    expect(address.value).toBe('abuse@example.com');
    fireEvent.change(address, { target: { value: ' zgloszenia@example.com ' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({ phishingReportAddress: 'zgloszenia@example.com' });
  });

  it('says when the undo window is off', () => {
    render(<SendingSection {...context({ settings: withSettings({ undoSeconds: 0 }) })} />);
    expect(screen.getByText(t.undoOff)).toBeTruthy();
  });
});

// The buttons of a row say what they act on in text for screen readers only (` <span class="nm-sr-only"> …`);
// the accessible name computed in jsdom drops the space before it, browsers keep it.
describe('identities', () => {
  it('lists the sender addresses, picks the default and removes one that may be removed', async () => {
    const removable = { ...identity, id: 'i2', email: 'drugi@example.com', mayDelete: true };
    const ctx = context({
      identities: () => Promise.resolve([identity, removable]),
      accountSettingsUrl: 'https://poczta.example.com/ustawienia',
    });
    render(<IdentitiesSection {...ctx} />);
    expect(await screen.findByText('Jan <jan@example.com>')).toBeTruthy();
    expect(screen.getAllByRole('radio')[0]).toHaveProperty('checked', true);
    fireEvent.click(screen.getAllByRole('radio')[1]!);
    expect(ctx.updateSettings).toHaveBeenCalledWith({ defaultIdentityId: 'i2' });
    expect(screen.queryByRole('button', { name: /Usuń\s*jan@/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Usuń\s*drugi@/ }));
    await waitFor(() => {
      expect(doubles(ctx).mail.deleteIdentity).toHaveBeenCalledWith('i2');
    });
    expect(screen.getByText(t.mailboxSettings).getAttribute('href')).toBe(
      'https://poczta.example.com/ustawienia',
    );
  });

  it('edits the name, reply-to, Bcc and signature of an identity', async () => {
    const ctx = context();
    render(<IdentitiesSection {...ctx} />);
    fireEvent.click(await screen.findByRole('button', { name: /Edytuj\s*jan@/ }));
    fireEvent.change(screen.getByLabelText(t.identityName), { target: { value: 'Jan Kowalski' } });
    fireEvent.change(screen.getByLabelText(t.replyTo), { target: { value: 'zły' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.recipientsInvalid);
    fireEvent.change(screen.getByLabelText(t.replyTo), { target: { value: 'biuro@example.com' } });
    fireEvent.change(screen.getByLabelText(t.identityBcc), { target: { value: 'archiwum@example.com' } });
    fireEvent.change(screen.getByLabelText(t.messageBody), { target: { value: 'Pozdrawiam' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saved)).toBeTruthy();
    expect(doubles(ctx).mail.saveIdentity).toHaveBeenCalledWith({
      id: 'i1',
      name: 'Jan Kowalski',
      replyTo: [{ name: null, email: 'biuro@example.com' }],
      bcc: [{ name: null, email: 'archiwum@example.com' }],
      textSignature: 'Pozdrawiam',
      htmlSignature: '<p>Pozdrawiam</p>',
    });
  });

  it('adds an identity, and reports a refusal', async () => {
    const ctx = context();
    render(<IdentitiesSection {...ctx} />);
    fireEvent.click(await screen.findByRole('button', { name: t.addIdentity }));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.recipientsInvalid);
    fireEvent.change(screen.getByLabelText(t.identityAddress), { target: { value: 'alias@example.com' } });
    fireEvent.change(screen.getByLabelText(t.identityName), { target: { value: 'Alias' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(doubles(ctx).mail.saveIdentity).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'alias@example.com', name: 'Alias', replyTo: null, bcc: null }),
      );
    });
    doubles(ctx).mail.saveIdentity.mockRejectedValueOnce(new Error('forbiddenFrom'));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saveFailed)).toBeTruthy();
  });

  it('reports identities that cannot be loaded', async () => {
    render(<IdentitiesSection {...context({ identities: () => Promise.reject(new Error('down')) })} />);
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
  });
});

describe('categories', () => {
  const existing = withSettings({ categories: [{ id: 'pilne', name: 'Pilne', color: 'red' }] });

  it('adds a category with a colour, and refuses an empty or repeated name', () => {
    const ctx = context({ settings: existing });
    render(<CategoriesSection {...ctx} />);
    fireEvent.click(screen.getByRole('button', { name: t.addCategory }));
    expect(screen.getByRole('alert').textContent).toBe(t.categoryNameEmpty);
    fireEvent.change(screen.getAllByLabelText(t.categoryName)[0]!, { target: { value: ' pilne ' } });
    fireEvent.click(screen.getByRole('button', { name: t.addCategory }));
    expect(screen.getByRole('alert').textContent).toBe(t.categoryExists);
    fireEvent.change(screen.getAllByLabelText(t.categoryName)[0]!, { target: { value: 'Dom i rodzina' } });
    fireEvent.change(screen.getAllByLabelText(t.categoryColor)[0]!, { target: { value: 'green' } });
    fireEvent.click(screen.getByRole('button', { name: t.addCategory }));
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({
      categories: [
        { id: 'pilne', name: 'Pilne', color: 'red' },
        { id: 'domirodzina', name: 'Dom i rodzina', color: 'green' },
      ],
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renames, recolours and deletes a category', () => {
    const ctx = context({ settings: existing });
    render(<CategoriesSection {...ctx} />);
    const name = screen.getAllByLabelText(t.categoryName)[1]!;
    fireEvent.change(name, { target: { value: 'Ważne' } });
    fireEvent.blur(name);
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({
      categories: [{ id: 'pilne', name: 'Ważne', color: 'red' }],
    });
    fireEvent.blur(name);
    fireEvent.change(name, { target: { value: ' ' } });
    fireEvent.blur(name);
    expect(ctx.updateSettings).toHaveBeenCalledTimes(2);
    fireEvent.change(screen.getAllByLabelText(t.categoryColor)[1]!, { target: { value: 'blue' } });
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({
      categories: [{ id: 'pilne', name: 'Pilne', color: 'blue' }],
    });
    fireEvent.click(screen.getByRole('button', { name: /Usuń\s*Pilne/ }));
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({ categories: [] });
  });

  it('says there are none yet', () => {
    render(<CategoriesSection {...context()} />);
    expect(screen.getByText(t.noCategories)).toBeTruthy();
  });
});

describe('templates', () => {
  const template = { id: 'm1', name: 'Powitanie', text: 'Dzień dobry', html: null };

  it('adds a template and refuses one without a name', async () => {
    const ctx = context();
    render(<TemplatesSection {...ctx} />);
    expect(await screen.findByText(t.noTemplates)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.addTemplate }));
    // The form lists the variables a template may use; a saved template closes the form.
    expect(screen.getByText(`${t.templateVariables}:`, { exact: false })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.templateNameEmpty);
    fireEvent.change(screen.getByLabelText(t.templateName), { target: { value: 'Podziękowanie' } });
    fireEvent.change(screen.getByLabelText(t.messageBody), { target: { value: 'Dziękuję {{name}}' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(doubles(ctx).templates.save).toHaveBeenCalledWith(
        { name: 'Podziękowanie', text: 'Dziękuję {{name}}', html: '<p>Dziękuję {{name}}</p>' },
        undefined,
      );
    });
  });

  it('edits and deletes a template, and reports a failed save', async () => {
    const ctx = context({
      templates: {
        list: vi.fn(() => Promise.resolve([template])),
        save: vi.fn(() => Promise.reject(new Error('x'))),
        remove: vi.fn(() => Promise.resolve()),
      } as never,
    });
    render(<TemplatesSection {...ctx} />);
    fireEvent.click(await screen.findByRole('button', { name: /Edytuj\s*Powitanie/ }));
    expect((screen.getByLabelText(t.templateName) as HTMLInputElement).value).toBe('Powitanie');
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saveFailed)).toBeTruthy();
    expect(doubles(ctx).templates.save).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Powitanie' }),
      'm1',
    );
    fireEvent.click(screen.getByRole('button', { name: /Usuń\s*Powitanie/ }));
    await waitFor(() => {
      expect(doubles(ctx).templates.remove).toHaveBeenCalledWith('m1');
    });
  });

  it('reports templates that cannot be loaded', async () => {
    render(
      <TemplatesSection
        {...context({ templates: { list: () => Promise.reject(new Error('down')) } as never })}
      />,
    );
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
  });
});

describe('shortcuts', () => {
  it('changes a binding, keeps a valid one, and puts back the keys when the new ones are not valid', () => {
    const ctx = context();
    render(<ShortcutsSection {...ctx} />);
    const compose = screen.getByLabelText(t.shortcut_compose) as HTMLInputElement;
    expect(compose.value).toBe('c');
    fireEvent.change(compose, { target: { value: 'n' } });
    fireEvent.blur(compose);
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({ shortcuts: { compose: 'n' } });
    fireEvent.change(compose, { target: { value: 'a b c d' } });
    fireEvent.blur(compose);
    expect(compose.value).toBe('c');
    fireEvent.change(compose, { target: { value: 'c' } });
    fireEvent.blur(compose);
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({ shortcuts: {} });
  });

  it('resets a changed binding and names conflicting ones', () => {
    const ctx = context({ settings: withSettings({ shortcuts: { compose: 'e' } }) });
    render(<ShortcutsSection {...ctx} />);
    expect(screen.getByRole('alert').textContent).toContain(`${t.shortcut_compose} / ${t.shortcut_archive}`);
    const row = screen.getByLabelText(t.shortcut_compose).closest('li')!;
    fireEvent.click(within(row).getByRole('button', { name: new RegExp(t.resetShortcut) }));
    expect(ctx.updateSettings).toHaveBeenLastCalledWith({ shortcuts: {} });
    const other = screen.getByLabelText(t.shortcut_reply).closest('li')!;
    expect(
      within(other)
        .getByRole('button', { name: new RegExp(t.resetShortcut) })
        .hasAttribute('disabled'),
    ).toBe(true);
  });
});

describe('delegation', () => {
  const anna: Delegate = { id: 'p1', name: 'Anna', email: 'anna@example.com', access: 'read' };

  function sharing(overrides: Record<string, unknown> = {}) {
    return {
      delegates: vi.fn(() => Promise.resolve([anna])),
      findPrincipal: vi.fn(() => Promise.resolve({ id: 'p2', name: 'Ola', email: 'ola@example.com' })),
      share: vi.fn(() => Promise.resolve(3)),
      ...overrides,
    };
  }

  it('is only for the own mailbox', () => {
    render(<DelegationSection {...context()} />);
    expect(screen.getByText(t.delegationUnavailable)).toBeTruthy();
  });

  it('lists who has access, grants it to a person found by address, refreshes and withdraws it', async () => {
    const fake = sharing();
    render(<DelegationSection {...context({ sharing: fake as never })} />);
    expect(await screen.findByRole('button', { name: /Odśwież\s*anna@/ })).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.delegateAddress), { target: { value: 'ola@example.com' } });
    fireEvent.change(screen.getByLabelText(t.delegateAccess), { target: { value: 'read-send' } });
    fireEvent.click(screen.getByRole('button', { name: t.delegateAdd }));
    await waitFor(() => {
      expect(fake.share).toHaveBeenCalledWith('p2', 'read-send');
    });
    fireEvent.click(await screen.findByRole('button', { name: /Odśwież\s*anna@/ }));
    await waitFor(() => {
      expect(fake.share).toHaveBeenCalledWith('p1', 'read');
    });
    fireEvent.click(screen.getByRole('button', { name: /Odbierz dostęp\s*anna@/ }));
    await waitFor(() => {
      expect(fake.share).toHaveBeenCalledWith('p1', null);
    });
  });

  it('says when nobody was found, when the server refuses, and when nobody has access', async () => {
    const fake = sharing({
      delegates: vi.fn(() => Promise.resolve([])),
      findPrincipal: vi.fn(() => Promise.resolve(null)),
    });
    render(<DelegationSection {...context({ sharing: fake as never })} />);
    expect(await screen.findByText(t.noDelegates)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.delegateAddress), { target: { value: 'nikt@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.delegateAdd }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.delegateNotFound);
    fake.findPrincipal.mockRejectedValueOnce(new Error('down'));
    fireEvent.click(screen.getByRole('button', { name: t.delegateAdd }));
    expect(await screen.findByText(t.saveFailed)).toBeTruthy();
    cleanup();
    render(
      <DelegationSection
        {...context({ sharing: sharing({ delegates: () => Promise.reject(new Error('down')) }) as never })}
      />,
    );
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
  });
});

describe('notifications', () => {
  it('turns notifications on, explains a refusal and a browser without them', () => {
    const enable = vi.fn();
    render(
      <NotificationsSection {...context({ notifications: { supported: true, state: 'off', enable } })} />,
    );
    fireEvent.click(screen.getByRole('button', { name: t.enableNotifications }));
    expect(enable).toHaveBeenCalled();
    cleanup();
    render(
      <NotificationsSection {...context({ notifications: { supported: true, state: 'denied', enable } })} />,
    );
    expect(screen.getByRole('alert').textContent).toBe(t.notificationsDenied);
    cleanup();
    render(
      <NotificationsSection {...context({ notifications: { supported: true, state: 'enabled', enable } })} />,
    );
    expect(screen.getByText(t.notificationsEnabled)).toBeTruthy();
    cleanup();
    render(
      <NotificationsSection {...context({ notifications: { supported: false, state: 'off', enable } })} />,
    );
    expect(screen.getByText(t.notificationsUnsupported)).toBeTruthy();
  });
});

describe('offline use', () => {
  const queued = (id: string, kind: 'send' | 'draft', failure: string | null) => ({
    id,
    kind,
    createdAt: 1,
    attempts: 0,
    failure,
    payload: {
      kind,
      identityId: 'i1',
      fields: { identityId: 'i1', to: '', cc: '', bcc: '', subject: id === 'w1' ? 'Plan' : '', text: '' },
    },
  });

  it('tells the state of the connection and lists the waiting messages with what went wrong', async () => {
    const ctx = context({
      online: false,
      outbox: {
        list: vi.fn(
          () =>
            Promise.resolve([queued('w1', 'send', null), queued('w2', 'draft', 'forbiddenFrom')]) as never,
        ),
        retry: vi.fn(() => Promise.resolve()),
        remove: vi.fn(() => Promise.resolve()),
      },
    });
    render(<OfflineSection {...ctx} />);
    expect(screen.getByText(t.connectionOffline)).toBeTruthy();
    expect(await screen.findByText(t.outboxFailed)).toBeTruthy();
    expect(screen.getByText(/Plan/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.retry }));
    expect(ctx.outbox.retry).toHaveBeenCalledWith('w2');
    fireEvent.click(screen.getAllByRole('button', { name: t.discard })[0]!);
    expect(ctx.outbox.remove).toHaveBeenCalledWith('w1');
  });

  it('says the outbox is empty and deletes the local copy on request', async () => {
    const ctx = context();
    render(<OfflineSection {...ctx} />);
    expect(screen.getByText(t.connectionOnline)).toBeTruthy();
    expect(await screen.findByText(t.outboxEmpty)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.clearLocalCopy }));
    expect(await screen.findByText(t.localCopyCleared)).toBeTruthy();
    expect(ctx.clearLocalCopy).toHaveBeenCalled();
  });

  it('keeps the outbox listed when it cannot be read, and does not claim a copy was deleted when it was not', async () => {
    const ctx = context({
      outbox: { list: vi.fn(() => Promise.reject(new Error('x'))), retry: vi.fn(), remove: vi.fn() },
      clearLocalCopy: vi.fn(() => Promise.reject(new Error('x'))),
    });
    render(<OfflineSection {...ctx} />);
    expect(await screen.findByText(t.outboxEmpty)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.clearLocalCopy }));
    await waitFor(() => {
      expect(ctx.clearLocalCopy).toHaveBeenCalled();
    });
    expect(screen.queryByText(t.localCopyCleared)).toBeNull();
  });
});

describe('settings page', () => {
  it('switches between sections from the list, and from the menu on a narrow screen', () => {
    const onSection = vi.fn();
    render(<SettingsPage context={context()} section="appearance" onSection={onSection} />);
    expect(screen.getByRole('heading', { name: t.settingsAppearance })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.settingsSending }));
    expect(onSection).toHaveBeenLastCalledWith('sending');
    fireEvent.change(screen.getByRole('combobox', { name: t.settings }), { target: { value: 'rules' } });
    expect(onSection).toHaveBeenLastCalledWith('rules');
    expect(screen.getByRole('button', { name: t.settingsAppearance }).getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it('warns when the settings could not be stored on the server', () => {
    render(
      <SettingsPage context={context({ settingsError: true })} section="appearance" onSection={vi.fn()} />,
    );
    expect(screen.getByRole('alert').textContent).toBe(t.settingsNotSaved);
  });

  it.each([
    ['sending', 'Wysyłanie'],
    ['identities', 'Tożsamości i podpisy'],
    ['categories', 'Kategorie'],
    ['templates', 'Szablony'],
    ['rules', 'Reguły wiadomości'],
    ['vacation', 'Odpowiedź automatyczna'],
    ['shortcuts', 'Skróty klawiszowe'],
    ['delegation', 'Delegowanie dostępu'],
    ['notifications', 'Powiadomienia'],
    ['appPasswords', 'Hasła aplikacji'],
    ['offline', 'Praca offline'],
  ] as const)('shows the section %s', async (section, title) => {
    render(<SettingsPage context={context()} section={section} onSection={vi.fn()} />);
    expect((await screen.findAllByRole('heading', { name: title })).length).toBeGreaterThan(0);
  });

  it('opens the folder manager from the folders section', () => {
    render(<SettingsPage context={context()} section="folders" onSection={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: t.manageFolders }));
    expect(screen.getByRole('dialog', { name: t.manageFolders })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.close }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
