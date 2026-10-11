import type { ReactNode } from 'react';
import type { MessageKey } from '../i18n/messages';
import { ThemeSwitcher } from '@nexus-mail/design-system/web';

/** Top bar; `logo` is the place of the brand mark, empty until the mark is approved. */
export function AppHeader({
  t,
  name,
  logo,
}: {
  t: Record<MessageKey, string>;
  name: string;
  logo?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line pb-4">
      <div className="flex items-center gap-3">
        {logo ? <span className="flex items-center">{logo}</span> : null}
        <h1 className="text-2xl font-semibold">{t.title}</h1>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <span className="text-muted">{name}</span>
        <ThemeSwitcher
          labels={{
            theme: t.theme,
            light: t.themeLight,
            dark: t.themeDark,
            amoled: t.themeAmoled,
            midnight: t.themeMidnight,
          }}
        />
      </div>
    </header>
  );
}
