// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { TasksPanel } from './tasks-panel';

const t = messages('pl');
const open = {
  id: 't1',
  '@type': 'Task' as const,
  calendarIds: { c1: true as const },
  title: 'Raport',
  due: '2026-10-06T12:00:00',
  progress: 'needs-action' as const,
};
const done = {
  id: 't2',
  '@type': 'Task' as const,
  calendarIds: { c1: true as const },
  title: 'Faktura',
  progress: 'completed' as const,
};

function tasksApi(overrides: Record<string, unknown> = {}) {
  return {
    calendars: vi.fn(() =>
      Promise.resolve([
        { id: 'c0', name: 'Inny', isSubscribed: true, sortOrder: 1 },
        { id: 'c1', name: 'Mój', isDefault: true, isSubscribed: true, sortOrder: 0 },
      ]),
    ),
    tasks: vi.fn(() => Promise.resolve([open, done])),
    save: vi.fn(() => Promise.resolve('t9')),
    update: vi.fn(() => Promise.resolve()),
    remove: vi.fn(() => Promise.resolve()),
    ...overrides,
  } as never as Parameters<typeof TasksPanel>[0]['api'] & Record<string, ReturnType<typeof vi.fn>>;
}

afterEach(cleanup);

describe('TasksPanel', () => {
  it('lists, adds, completes, reopens and removes tasks', async () => {
    const api = tasksApi();
    const onClose = vi.fn();
    render(<TasksPanel t={t} api={api} timeZone="Europe/Warsaw" onClose={onClose} />);
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect(await screen.findByText('Raport')).toBeTruthy();
    expect(screen.getByText('2026-10-06 12:00')).toBeTruthy();

    fireEvent.click(screen.getByText(t.addTask));
    expect(screen.getByRole('alert').textContent).toBe(t.taskInvalid);
    fireEvent.change(screen.getByLabelText(t.taskTitle), { target: { value: ' Zadzwonić ' } });
    fireEvent.change(screen.getByLabelText(t.taskDue), { target: { value: '2026-10-07T09:30' } });
    fireEvent.click(screen.getByText(t.addTask));
    await waitFor(() => {
      expect(api.save).toHaveBeenCalledWith({
        '@type': 'Task',
        calendarIds: { c1: true },
        title: 'Zadzwonić',
        due: '2026-10-07T09:30:00',
        timeZone: 'Europe/Warsaw',
        progress: 'needs-action',
      });
    });
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    fireEvent.change(screen.getByLabelText(t.taskTitle), { target: { value: 'Bez terminu' } });
    fireEvent.click(screen.getByText(t.addTask));
    await waitFor(() => {
      expect(api.save).toHaveBeenLastCalledWith({
        '@type': 'Task',
        calendarIds: { c1: true },
        title: 'Bez terminu',
        progress: 'needs-action',
      });
    });

    const boxes = screen.getAllByRole('checkbox');
    fireEvent.click(boxes[0]!);
    await waitFor(() => {
      expect(api.update).toHaveBeenLastCalledWith('t1', { progress: 'completed' });
    });
    fireEvent.click(boxes[1]!);
    await waitFor(() => {
      expect(api.update).toHaveBeenLastCalledWith('t2', { progress: 'needs-action' });
    });
    fireEvent.click(screen.getByRole('button', { name: `${t.delete} Raport` }));
    await waitFor(() => {
      expect(api.remove).toHaveBeenCalledWith('t1');
    });
    fireEvent.click(screen.getByText(t.close));
    expect(onClose).toHaveBeenCalled();
  });

  it('reports no tasks, load and save failures', async () => {
    const empty = tasksApi({
      tasks: vi.fn(() => Promise.resolve([])),
      calendars: vi.fn(() => Promise.resolve([])),
    });
    const view = render(<TasksPanel t={t} api={empty} timeZone="UTC" onClose={vi.fn()} />);
    expect(await screen.findByText(t.noTasks)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.taskTitle), { target: { value: 'X' } });
    fireEvent.click(screen.getByText(t.addTask));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
    view.unmount();

    const failing = tasksApi({ tasks: vi.fn(() => Promise.reject(new Error('down'))) });
    render(<TasksPanel t={t} api={failing} timeZone="UTC" onClose={vi.fn()} />);
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
  });
});
