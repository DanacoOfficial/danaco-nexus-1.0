// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/mail-surfaces.test.tsx
// Responsibility:   Implements mail-surfaces.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Editor, EditorRow } from './editor.js';
import { Reader, type ReaderProps } from './reader.js';
import { TaskList, type TaskItem } from './task-list.js';

afterEach(cleanup);

const readerProps: ReaderProps = {
  subject: 'Harmonogram',
  from: { name: 'Anna Kowalska', email: 'anna@firma.pl' },
  recipients: [
    { name: 'Jan Nowak', email: 'jan@firma.pl' },
    { name: null, email: 'zespol@firma.pl' },
  ],
  dateLabel: '11 października 2026',
  dateTime: '2026-10-11T09:12:00+02:00',
  labels: { noSubject: '(bez tematu)', to: 'Do', attachments: 'Załączniki' },
  children: <p>treść</p>,
};

describe('Reader', () => {
  it('names the article by its subject and lists sender, recipients and date', () => {
    render(<Reader {...readerProps} />);
    const article = screen.getByRole('article', { name: 'Harmonogram' });
    expect(article).toBeTruthy();
    expect(screen.getByText('Anna Kowalska')).toBeTruthy();
    expect(screen.getByText('<anna@firma.pl>')).toBeTruthy();
    expect(screen.getByText(/Do: Jan Nowak, zespol@firma.pl/)).toBeTruthy();
    expect(screen.getByText('11 października 2026').getAttribute('datetime')).toBe(
      '2026-10-11T09:12:00+02:00',
    );
    expect(screen.getByText('treść')).toBeTruthy();
  });

  it('falls back to the placeholder subject and omits the address of a nameless sender', () => {
    render(<Reader {...readerProps} subject={null} from={{ name: null, email: 'x@y.pl' }} />);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('(bez tematu)');
    expect(document.querySelector('.nm-reader-address')).toBeNull();
  });

  it('renders actions and the notice when given', () => {
    render(
      <Reader
        {...readerProps}
        actions={<button>Odpowiedz</button>}
        notice={<span>Zdalne obrazy zablokowane</span>}
      />,
    );
    expect(screen.getByRole('button', { name: 'Odpowiedz' })).toBeTruthy();
    expect(screen.getByText('Zdalne obrazy zablokowane')).toBeTruthy();
  });

  it('opens attachments and hides an empty attachment section', () => {
    const onOpenAttachment = vi.fn();
    const { rerender } = render(
      <Reader
        {...readerProps}
        attachments={[{ id: 'a1', name: 'plan.pdf', sizeLabel: '1,2 MB' }]}
        onOpenAttachment={onOpenAttachment}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /plan.pdf/ }));
    expect(onOpenAttachment).toHaveBeenCalledWith('a1');
    rerender(<Reader {...readerProps} attachments={[]} />);
    expect(screen.queryByText('Załączniki')).toBeNull();
  });

  it('does not fail when an attachment is opened without a handler', () => {
    render(<Reader {...readerProps} attachments={[{ id: 'a1', name: 'plan.pdf', sizeLabel: '1 KB' }]} />);
    fireEvent.click(screen.getByRole('button', { name: /plan.pdf/ }));
    expect(screen.getByRole('article')).toBeTruthy();
  });
});

describe('Editor', () => {
  function renderEditor(onSubmit: () => void, status?: string) {
    return render(
      <Editor
        label="Nowa wiadomość"
        onSubmit={onSubmit}
        {...(status === undefined ? {} : { status })}
        fields={
          <EditorRow label="Do" htmlFor="to">
            <input id="to" />
          </EditorRow>
        }
        toolbar={<div>pasek</div>}
        footer={<button type="submit">Wyślij</button>}
      >
        <div>treść</div>
      </Editor>,
    );
  }

  it('is a named form whose rows label their controls', () => {
    renderEditor(() => undefined, 'Zapisano szkic');
    expect(screen.getByRole('form', { name: 'Nowa wiadomość' })).toBeTruthy();
    expect(screen.getByLabelText('Do')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Zapisano szkic');
    expect(screen.getByText('pasek')).toBeTruthy();
  });

  it('submits through the form and the keyboard shortcut', () => {
    const onSubmit = vi.fn();
    renderEditor(onSubmit);
    fireEvent.click(screen.getByRole('button', { name: 'Wyślij' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(screen.getByText('treść'), { key: 'Enter', ctrlKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(screen.getByText('treść'), { key: 'Enter', metaKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(3);
    fireEvent.keyDown(screen.getByText('treść'), { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledTimes(3);
  });

  it('works without a toolbar and with an empty status', () => {
    render(
      <Editor label="E" onSubmit={() => undefined} fields={null} footer={null}>
        x
      </Editor>,
    );
    expect(document.querySelector('.nm-editor-toolbar')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('');
  });
});

describe('TaskList', () => {
  const labels = { list: 'Zadania', empty: 'Brak zadań', overdue: 'Po terminie', highPriority: 'Pilne' };
  const tasks: TaskItem[] = [
    {
      id: 't1',
      title: 'Odpowiedzieć',
      done: false,
      priority: 'high',
      dueLabel: 'dziś',
      note: 'Pilna sprawa',
    },
    { id: 't2', title: 'Faktura', done: false, overdue: true, dueLabel: '8 paź' },
    { id: 't3', title: 'Zamówienie', done: true, overdue: true, dueLabel: '5 paź' },
  ];

  it('lists tasks as checkboxes named by their titles', () => {
    render(<TaskList tasks={tasks} labels={labels} onToggle={() => undefined} />);
    expect(screen.getByRole('list', { name: 'Zadania' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Odpowiedzieć' })).toHaveProperty('checked', false);
    expect(screen.getByRole('checkbox', { name: 'Zamówienie' })).toHaveProperty('checked', true);
    expect(screen.getByText('Pilne')).toBeTruthy();
    expect(screen.getByText('Pilna sprawa')).toBeTruthy();
  });

  it('marks only open overdue tasks', () => {
    render(<TaskList tasks={tasks} labels={labels} onToggle={() => undefined} />);
    expect(screen.getByText('Po terminie: 8 paź')).toBeTruthy();
    expect(screen.getByText('5 paź')).toBeTruthy();
    expect(screen.getByText('dziś').hasAttribute('data-overdue')).toBe(false);
  });

  it('reports toggles with the new state', () => {
    const onToggle = vi.fn();
    render(<TaskList tasks={tasks} labels={labels} onToggle={onToggle} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Odpowiedzieć' }));
    expect(onToggle).toHaveBeenCalledWith('t1', true);
  });

  it('opens details through the title button when a handler is given', () => {
    const onOpen = vi.fn();
    render(
      <TaskList tasks={tasks} labels={labels} onToggle={() => undefined} onOpen={onOpen} className="extra" />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Faktura' }));
    expect(onOpen).toHaveBeenCalledWith('t2');
    expect(screen.getByRole('list').className).toContain('extra');
  });

  it('shows the empty message', () => {
    render(<TaskList tasks={[]} labels={labels} onToggle={() => undefined} />);
    expect(screen.getByRole('status').textContent).toBe('Brak zadań');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
