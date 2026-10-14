import type { LogoMark } from '@nexus-mail/design-system/web';

/**
 * The mark of the approved brand direction ("Wysyłka", palette "Głębia"), copied to `src/brand/logo-mark.json` by
 * `pnpm run icons`. The glob keeps the interface building when the copy is missing: the screens then show the name of
 * the product instead of the mark.
 */
const found = import.meta.glob<LogoMark>('./brand/logo-mark.json', { eager: true, import: 'default' });

export const brandMark: LogoMark | null = Object.values(found)[0] ?? null;
