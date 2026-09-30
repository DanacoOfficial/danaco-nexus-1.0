// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { NotesPanel } from './notes-panel';

const t = messages('pl');
const shopping = { id: 'n1', title: 'Zakupy', text: 'mleko, chleb', updatedAt: '2026-09-30T10:00:00Z' };
const untitled = { id: 'n2', title: '', text: 'luźna myśl', updatedAt: '2026-09-29T10:00:00Z' };

function notesApi(overrides: Record<string, unknown> = {}) {
  return {
    list: vi.fn(() => Promise.resolve([shopping, untitled])),
    save: vi.fn(() => Promise.resolve('n9')),
    remove: vi.fn(() => Promise.resolve()),
    ...overrides,
  } as never as Parameters<typeof NotesPanel>[0]['api'] & Record<string, ReturnType<typeof vi.fn>>;
}

afterEach(cleanup);

describe('NotesPanel', () => {
  it('lists, writes, edits and removes notes', async () => {
    const api = notesApi();
    const onClose = vi.fn();
    render(<NotesPanel t={t} api={api} onClose={onClose} />);
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect(await screen.findByText('Zakupy')).toBeTruthy();
    expect(screen.getByText(t.noSubject)).toBeTruthy();

    fireEvent.click(screen.getByText(t.addNote));
    expect(screen.getByRole('alert').textContent).toBe(t.noteInvalid);
    fireEvent.change(screen.getByLabelText(t.noteTitle), { target: { value: ' Plan ' } });
    fireEvent.change(screen.getByLabelText(t.noteText), { target: { value: 'punkt 1' } });
    fireEvent.click(screen.getByText(t.addNote));
    await waitFor(() => {
      expect(api.save).toHaveBeenCalledWith('Plan', 'punkt 1', undefined);
    });
    await waitFor(() => {
      expect((screen.getByLabelText(t.noteTitle) as HTMLInputElement).value).toBe('');
    });

    fireEvent.click(screen.getByText('Zakupy'));
    expect((screen.getByLabelText(t.noteText) as HTMLTextAreaElement).value).toBe('mleko, chleb');
    fireEvent.change(screen.getByLabelText(t.noteText), { target: { value: 'mleko' } });
    fireEvent.click(screen.getByText(t.save));
    await waitFor(() => {
      expect(api.save).toHaveBeenLastCalledWith('Zakupy', 'mleko', 'n1');
    });

    fireEvent.click(screen.getByRole('button', { name: `${t.delete} ${t.noSubject}` }));
    await waitFor(() => {
      expect(api.remove).toHaveBeenCalledWith('n2');
    });
    fireEvent.click(screen.getByText(t.close));
    expect(onClose).toHaveBeenCalled();
  });

  it('reports no notes, load and save failures', async () => {
    const empty = notesApi({
      list: vi.fn(() => Promise.resolve([])),
      save: vi.fn(() => Promise.reject(new Error('quota'))),
    });
    const view = render(<NotesPanel t={t} api={empty} onClose={vi.fn()} />);
    expect(await screen.findByText(t.noNotes)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.noteText), { target: { value: 'x' } });
    fireEvent.click(screen.getByText(t.addNote));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
    view.unmount();

    render(
      <NotesPanel
        t={t}
        api={notesApi({ list: vi.fn(() => Promise.reject(new Error('down'))) })}
        onClose={vi.fn()}
      />,
    );
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
  });
});
