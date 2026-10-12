'use client';

import { THEME_BOOT_SCRIPT } from '@nexus-mail/design-system/web';

/**
 * Sets the chosen theme before the first paint (see `brand-logo.tsx` for why this is a client module). The browser hides
 * the nonce of a script it already ran, so the element is excluded from the comparison during hydration.
 */
export function ThemeBootScript({ nonce }: { nonce?: string | undefined }) {
  return <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />;
}
