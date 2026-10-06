// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { ContactsPanel } from './contacts-panel';

const t = messages('pl');
const anna = {
  id: 'c1',
  addressBookIds: { b1: true as const },
  name: { full: 'Anna Nowak' },
  emails: { e: { address: 'anna@example.com' } },
};
const bare = { id: 'c2', addressBookIds: { b1: true as const } };

function contactsApi(overrides: Record<string, unknown> = {}) {
  return {
    addressBooks: vi.fn(() =>
      Promise.resolve([
        { id: 'b0', name: 'Inna', isDefault: false, isSubscribed: true, sortOrder: 1 },
        { id: 'b1', name: 'Osobista', isDefault: true, isSubscribed: true, sortOrder: 0 },
      ]),
    ),
    search: vi.fn(() => Promise.resolve([anna, bare])),
    save: vi.fn(() => Promise.resolve('c9')),
    remove: vi.fn(() => Promise.resolve()),
    ...overrides,
  } as never as Parameters<typeof ContactsPanel>[0]['api'] & Record<string, ReturnType<typeof vi.fn>>;
}

afterEach(cleanup);

describe('ContactsPanel', () => {
  it('searches, adds to the default address book and removes contacts', async () => {
    const api = contactsApi();
    const onClose = vi.fn();
    render(<ContactsPanel t={t} api={api} onClose={onClose} />);
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect(await screen.findByText('Anna Nowak')).toBeTruthy();
    expect(screen.getByText('anna@example.com')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.search), { target: { value: 'ann' } });
    await waitFor(() => {
      expect(api.search).toHaveBeenLastCalledWith('ann', 200);
    });

    fireEvent.change(screen.getByLabelText(t.contactEmail), { target: { value: 'zle' } });
    // The browser's own check of type="email" would stop a click; the panel checks the address too.
    fireEvent.submit(screen.getByText(t.addContact).closest('form')!);
    expect(screen.getByRole('alert').textContent).toBe(t.contactInvalid);
    fireEvent.change(screen.getByLabelText(t.contactName), { target: { value: ' Ewa ' } });
    fireEvent.change(screen.getByLabelText(t.contactEmail), { target: { value: 'ewa@example.com ' } });
    fireEvent.click(screen.getByText(t.addContact));
    await waitFor(() => {
      expect(api.save).toHaveBeenCalledWith({
        addressBookIds: { b1: true },
        name: { full: 'Ewa' },
        emails: { main: { address: 'ewa@example.com' } },
      });
    });
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    fireEvent.change(screen.getByLabelText(t.contactEmail), { target: { value: 'bez@example.com' } });
    fireEvent.click(screen.getByText(t.addContact));
    await waitFor(() => {
      expect(api.save).toHaveBeenLastCalledWith({
        addressBookIds: { b1: true },
        emails: { main: { address: 'bez@example.com' } },
      });
    });

    fireEvent.click(screen.getByRole('button', { name: `${t.delete} Anna Nowak` }));
    await waitFor(() => {
      expect(api.remove).toHaveBeenCalledWith('c1');
    });
    fireEvent.click(screen.getByText(t.close));
    expect(onClose).toHaveBeenCalled();
  });

  it('reports an empty book, load and save failures', async () => {
    const empty = contactsApi({
      search: vi.fn(() => Promise.resolve([])),
      addressBooks: vi.fn(() => Promise.resolve([])),
    });
    const view = render(<ContactsPanel t={t} api={empty} onClose={vi.fn()} />);
    expect(await screen.findByText(t.noContacts)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.contactEmail), { target: { value: 'x@example.com' } });
    fireEvent.click(screen.getByText(t.addContact));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
    view.unmount();

    const failing = contactsApi({ search: vi.fn(() => Promise.reject(new Error('down'))) });
    const second = render(<ContactsPanel t={t} api={failing} onClose={vi.fn()} />);
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
    second.unmount();

    const broken = contactsApi({ remove: vi.fn(() => Promise.reject(new Error('gone'))) });
    render(<ContactsPanel t={t} api={broken} onClose={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: `${t.delete} Anna Nowak` }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
  });
});
