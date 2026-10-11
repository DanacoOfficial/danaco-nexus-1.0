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
  'delegation',
  'notifications',
  'appPasswords',
  'accounts',
  'assistant',
  'offline',
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/** On a narrow screen the mail columns are screens of their own: folders, list, message. */
export const PANES = ['folders', 'list', 'reader'] as const;
export type Pane = (typeof PANES)[number];

export interface Route {
  module: ModuleId;
  pane: Pane;
  section: SettingsSection;
}

export const DEFAULT_ROUTE: Route = { module: 'mail', pane: 'list', section: 'appearance' };

const isModule = (value: string | undefined): value is ModuleId => MODULES.includes(value as ModuleId);
const isPane = (value: string | undefined): value is Pane => PANES.includes(value as Pane);
const isSection = (value: string | undefined): value is SettingsSection =>
  SETTINGS_SECTIONS.includes(value as SettingsSection);

/** Reads `#/mail/reader`, `#/settings/rules` and the like; anything else is the mail list. */
export function parseRoute(hash: string): Route {
  const [module, detail] = hash.replace(/^#\/?/, '').split('/');
  if (!isModule(module)) return DEFAULT_ROUTE;
  if (module === 'mail') return { ...DEFAULT_ROUTE, pane: isPane(detail) ? detail : 'list' };
  if (module === 'settings')
    return { ...DEFAULT_ROUTE, module, section: isSection(detail) ? detail : 'appearance' };
  return { ...DEFAULT_ROUTE, module };
}

export function formatRoute(route: Route): string {
  if (route.module === 'mail') return `#/mail/${route.pane}`;
  if (route.module === 'settings') return `#/settings/${route.section}`;
  return `#/${route.module}`;
}

/** The screen the "back" button leads to, or null on the first screen of the app. */
export function parentRoute(route: Route): Route | null {
  if (route.module === 'mail') {
    if (route.pane === 'reader') return { ...route, pane: 'list' };
    if (route.pane === 'list') return { ...route, pane: 'folders' };
    return null;
  }
  return { ...DEFAULT_ROUTE, pane: 'folders' };
}

export function sameRoute(a: Route, b: Route): boolean {
  return a.module === b.module && a.pane === b.pane && a.section === b.section;
}
