export const THEME_NAMES = ['light', 'dark', 'amoled', 'midnight'] as const;
export type ThemeName = (typeof THEME_NAMES)[number];
export type ThemeChoice = ThemeName | 'system';

/** The theme to show: the chosen one, or the light/dark one of the system. */
export function effectiveTheme(choice: ThemeChoice, systemScheme: string | null | undefined): ThemeName {
  if (choice !== 'system') return choice;
  return systemScheme === 'dark' ? 'dark' : 'light';
}

/** Style of the status bar that stays readable on the theme's canvas. */
export function statusBarStyle(name: ThemeName): 'light' | 'dark' {
  return name === 'light' ? 'dark' : 'light';
}
