// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/route.ts
// Responsibility:   Implements route.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { CALENDAR_VIEWS, type CalendarView, type TaskView } from '@nexus-mail/domain';

export const MODULES = ['mail', 'calendar', 'tasks', 'contacts', 'notes', 'settings'] as const;
export type ModuleId = (typeof MODULES)[number];

export const SETTINGS_SECTIONS = [
  'appearance',
  'sending',
  'identities',
  'categories',
  'folders',
  'templates',
  'rules',
  'vacation',
  'shortcuts',
  'calendar',
  'booking',
  'delegation',
  'notifications',
  'appPasswords',
  'connect',
  'accounts',
  'offline',
  'crypto',
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/** On a narrow screen the mail columns are screens of their own: folders, list, message. */
export const PANES = ['folders', 'list', 'reader'] as const;
export type Pane = (typeof PANES)[number];

export const TASK_VIEWS: readonly TaskView[] = ['today', 'upcoming', 'all', 'done'];

export interface Route {
  module: ModuleId;
  pane: Pane;
  section: SettingsSection;
  /** Calendar: the view and the day it is centred on (null means today). */
  view: CalendarView;
  date: string | null;
  /** Tasks: the list shown. */
  taskView: TaskView;
  /** Contacts and notes: the card or note that is open. */
  item: string | null;
}

export const DEFAULT_ROUTE: Route = {
  module: 'mail',
  pane: 'list',
  section: 'appearance',
  view: 'week',
  date: null,
  taskView: 'today',
  item: null,
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const isModule = (value: string | undefined): value is ModuleId => MODULES.includes(value as ModuleId);
const isPane = (value: string | undefined): value is Pane => PANES.includes(value as Pane);
const isSection = (value: string | undefined): value is SettingsSection =>
  SETTINGS_SECTIONS.includes(value as SettingsSection);
const isView = (value: string | undefined): value is CalendarView =>
  CALENDAR_VIEWS.includes(value as CalendarView);
const isTaskView = (value: string | undefined): value is TaskView => TASK_VIEWS.includes(value as TaskView);

function decode(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/** Reads `#/mail/reader`, `#/settings/rules`, `#/calendar/week/2026-10-12` and the like; anything else is the mail list. */
export function parseRoute(hash: string): Route {
  const [module, detail, extra] = hash.replace(/^#\/?/, '').split('/');
  if (!isModule(module)) return DEFAULT_ROUTE;
  if (module === 'mail') return { ...DEFAULT_ROUTE, pane: isPane(detail) ? detail : 'list' };
  if (module === 'settings')
    return { ...DEFAULT_ROUTE, module, section: isSection(detail) ? detail : 'appearance' };
  if (module === 'calendar')
    return {
      ...DEFAULT_ROUTE,
      module,
      view: isView(detail) ? detail : 'week',
      date: extra !== undefined && DATE.test(extra) ? extra : null,
    };
  if (module === 'tasks')
    return { ...DEFAULT_ROUTE, module, taskView: isTaskView(detail) ? detail : 'today' };
  return { ...DEFAULT_ROUTE, module, item: decode(detail) };
}

export function formatRoute(route: Route): string {
  switch (route.module) {
    case 'mail':
      return `#/mail/${route.pane}`;
    case 'settings':
      return `#/settings/${route.section}`;
    case 'calendar':
      if (route.date) return `#/calendar/${route.view}/${route.date}`;
      return route.view === 'week' ? '#/calendar' : `#/calendar/${route.view}`;
    case 'tasks':
      return route.taskView === 'today' ? '#/tasks' : `#/tasks/${route.taskView}`;
    case 'contacts':
    case 'notes':
      return route.item ? `#/${route.module}/${encodeURIComponent(route.item)}` : `#/${route.module}`;
  }
}

/** The screen the "back" button leads to, or null on the first screen of the app. */
export function parentRoute(route: Route): Route | null {
  if (route.module === 'mail') {
    if (route.pane === 'reader') return { ...route, pane: 'list' };
    if (route.pane === 'list') return { ...route, pane: 'folders' };
    return null;
  }
  if ((route.module === 'contacts' || route.module === 'notes') && route.item)
    return { ...route, item: null };
  return { ...DEFAULT_ROUTE, pane: 'folders' };
}

export function sameRoute(a: Route, b: Route): boolean {
  return formatRoute(a) === formatRoute(b);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
