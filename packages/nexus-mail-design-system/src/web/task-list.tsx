// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/task-list.tsx
// Responsibility:   Implements task-list.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useId } from 'react';
import { Badge } from './badge.js';

export type TaskPriority = 'high' | 'normal' | 'low';

export interface TaskItem {
  id: string;
  title: string;
  done: boolean;
  /** Due date already formatted for the locale. */
  dueLabel?: string;
  overdue?: boolean;
  priority?: TaskPriority;
  note?: string;
}

export interface TaskListLabels {
  list: string;
  empty: string;
  overdue: string;
  highPriority: string;
}

export interface TaskListProps {
  tasks: readonly TaskItem[];
  labels: TaskListLabels;
  onToggle: (id: string, done: boolean) => void;
  /** Makes the title a button that opens the task details. */
  onOpen?: (id: string) => void;
  className?: string;
}

interface TaskRowProps {
  task: TaskItem;
  labels: TaskListLabels;
  onToggle: (id: string, done: boolean) => void;
  onOpen: ((id: string) => void) | undefined;
}

function TaskRow({ task, labels, onToggle, onOpen }: TaskRowProps) {
  const titleId = useId();
  return (
    <li className="nm-task" data-done={task.done || undefined}>
      <input
        type="checkbox"
        className="nm-task-check"
        checked={task.done}
        aria-labelledby={titleId}
        onChange={(event) => {
          onToggle(task.id, event.target.checked);
        }}
      />
      <div className="nm-task-body">
        {onOpen ? (
          <button
            type="button"
            className="nm-task-title nm-task-title-button"
            id={titleId}
            onClick={() => {
              onOpen(task.id);
            }}
          >
            {task.title}
          </button>
        ) : (
          <span className="nm-task-title" id={titleId}>
            {task.title}
          </span>
        )}
        {task.note ? <span className="nm-task-note">{task.note}</span> : null}
      </div>
      <div className="nm-task-meta">
        {task.priority === 'high' ? <Badge tone="warning">{labels.highPriority}</Badge> : null}
        {task.dueLabel ? (
          <span className="nm-task-due" data-overdue={task.overdue && !task.done ? '' : undefined}>
            {task.overdue && !task.done ? `${labels.overdue}: ${task.dueLabel}` : task.dueLabel}
          </span>
        ) : null}
      </div>
    </li>
  );
}

export function TaskList({ tasks, labels, onToggle, onOpen, className }: TaskListProps) {
  if (tasks.length === 0) {
    return (
      <p className="nm-task-empty" role="status">
        {labels.empty}
      </p>
    );
  }
  return (
    <ul className={className ? `nm-task-list ${className}` : 'nm-task-list'} aria-label={labels.list}>
      {tasks.map((task) => (
        <TaskRow key={task.id} task={task} labels={labels} onToggle={onToggle} onOpen={onOpen} />
      ))}
    </ul>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
